// BL-07 (Ada S1-08 check 11/7, B, by felix): a broken handwriting receipt is set aside, but the ones after it must not
// follow it out. The 100-letter count (carry) runs over every receipt, so a missing one changed the expected minutes of
// every later receipt. Set-aside receipts now still count their letters in the carry, and nothing else.
jest.mock('../lib/supabase',()=>({supabase:{}}));
import {openSavedData} from '../lib/safeLoad';
import {record} from './safeLoadLedger.fixture';
import type {RoutineData} from '../lib/routineModel';

const at=new Date(2026,10,8,12);
const receiptsAside=(d:RoutineData)=>(d.setAside??[]).filter(r=>/^handwritingReceipts\[\d+\]$/.test(r.where)).length;

test('repro: one broken receipt among 7, and how many stay',()=>{
 const d=record(),n=d.handwritingReceipts!.length;
 expect(n).toBe(7);
 const broken=JSON.parse(JSON.stringify(d)) as RoutineData;
 broken.handwritingReceipts![1].lines=['x']; // its letter count no longer matches its units
 const opened=openSavedData(broken,at);
 // Only the broken one goes aside; the six after and around it stay.
 expect(receiptsAside(opened)).toBe(1);
 expect(opened.handwritingReceipts).toHaveLength(n-1);
 expect(opened.handwritingReceipts!.map(r=>r.id)).toEqual(d.handwritingReceipts!.filter((_,i)=>i!==1).map(r=>r.id));
});

import {validateRoutineData} from '../lib/safeLoad';
import {outputCarry} from '../lib/handwriting';
import {earned,getDay} from '../lib/routineModel';
import {moneySummary} from '../lib/moneyRewards';
import {bigRecord} from './safeLoadLedger.fixture';

const minutesByDay=(d:RoutineData)=>Object.fromEntries(Object.keys(d.days).sort().map(k=>[k,{earned:earned(getDay(d,k)),hand:d.days[k].bonus?.handwriting??0,rest:d.days[k].bonus?.focusBreak??0}]));
const breakAt=(d:RoutineData,i:number)=>{const b=JSON.parse(JSON.stringify(d)) as RoutineData;b.handwritingReceipts![i].lines=['x'];return b;};

describe('normal data: nothing changes (Felix: minutes, money and penalties exactly as before)',()=>{
 test.each([['record',record],['bigRecord',bigRecord]] as const)('%s opens as the very same object, same carry, same day minutes and wallet',(_,make)=>{
  const d=make(),before=JSON.stringify(d);
  const opened=openSavedData(d,at);
  expect(opened).toBe(d);
  expect(JSON.stringify(opened)).toBe(before);
  expect(outputCarry(opened)).toBe(outputCarry(JSON.parse(before)));
  expect(minutesByDay(opened)).toEqual(minutesByDay(JSON.parse(before)));
  expect(moneySummary(opened)).toEqual(moneySummary(JSON.parse(before)));
 });
});

describe('one broken receipt: only it goes aside, the rest keep their minutes',()=>{
 test.each([1,3,5])('receipt %i broken',i=>{
  const d=record(),opened=openSavedData(breakAt(d,i),at);
  expect(receiptsAside(opened)).toBe(1);
  const kept=new Map(opened.handwritingReceipts!.map(r=>[r.id,r]));
  for(const [n,r] of d.handwritingReceipts!.entries()){
   if(n===i){expect(kept.has(r.id)).toBe(false);continue;}
   expect(kept.get(r.id)?.minutes).toBe(r.minutes);
  }
  // The letters of the broken one still count, so the next photo pays as it would have.
  expect(outputCarry(opened)).toBe(outputCarry(d));
  // No day ends up with more minutes, and the wallet never rises.
  const was=minutesByDay(d),now=minutesByDay(opened);
  for(const k of Object.keys(was))expect(now[k].earned).toBeLessThanOrEqual(was[k].earned);
  expect(moneySummary(opened).balance).toBeLessThanOrEqual(moneySummary(d).balance);
 });
 test('opened again (the next app start), it is the same object: nothing more goes aside later',()=>{
  const once=openSavedData(breakAt(record(),1),at);
  expect(()=>validateRoutineData(once)).not.toThrow();
  expect(openSavedData(once,at)).toBe(once);
 });
 test('only the receipt and its own day ledger line are kept aside, unchanged',()=>{
  const d=record(),opened=openSavedData(breakAt(d,1),at);
  const rows=(opened.setAside??[]).filter(r=>/^handwritingReceipts/.test(r.where));
  expect(rows.map(r=>r.where)).toEqual(['handwritingReceipts[1]']);
  expect((rows[0].value as {id:string}).id).toBe(d.handwritingReceipts![1].id);
 });
});

// Ada's review (11/8): when the set-aside receipt held the highest rewardOrder, the next photos took that same order, so on
// the next start the carry order disagreed with the checks and one more receipt went aside. New receipts now start after
// the set-aside orders too.
import {claimFocusPlan} from '../lib/focusRamp';
import {acceptHandwriting,settleHandwritingRewards} from '../lib/handwriting';
import {skipBookBreak,startBookTimer,takeEarnedBreak} from '../lib/bookStudy';
import {reconcileMoneyRewards} from '../lib/moneyRewards';
import {routineDay} from '../lib/routineModel';

describe('after a receipt is set aside, new photos do not reuse its place (Ada)',()=>{
 const sec=1000,min=60*sec,subject='수능';
 const text=(n:number,seed:string)=>Array.from({length:n},(_,i)=>String.fromCharCode(seed.charCodeAt(0)+i)).join('');
 let k=900;
 function newDay(d:RoutineData,day:number,photos:number){
  const t=new Date(2026,10,day,9).getTime();
  d=claimFocusPlan(d,`plan-x${day}`,subject,'기출',t);
  d=startBookTimer(d,`run-x${day}`,subject,t,120,'output');
  d=reconcileMoneyRewards(d,takeEarnedBreak(d,t+120*sec),routineDay(new Date(t)),new Date(t+120*sec));
  d=skipBookBreak(d,d.bookTimer!.id,`run2-x${day}`,t+3*min);
  for(let i=0;i<photos;i++){const when=t+(10+i*10)*min;k++;
   d=reconcileMoneyRewards(d,settleHandwritingRewards(acceptHandwriting(d,`px-${day}-${i}`,k.toString(16).padStart(64,'0'),subject,{lines:[text(45+i,String.fromCharCode(0xB000+k*60))],languages:['ko'],quality:'readable',message:''},new Date(when)),when),routineDay(new Date(when)),new Date(when));}
  return d;
 }
 test.each([6,5,3,0])('receipt %i broken → open → new day, 3 photos → open again: still only one aside',i=>{
  const once=openSavedData(breakAt(record(),i),at);
  expect(receiptsAside(once)).toBe(1);
  const d=newDay(JSON.parse(JSON.stringify(once)),7,3);
  const used=new Set(once.handwritingReceipts!.map((r,n)=>r.rewardOrder??n));
  for(const row of once.setAside??[])if(/^handwritingReceipts/.test(row.where))used.add((row.value as {rewardOrder?:number}).rewardOrder??i);
  for(const r of d.handwritingReceipts!.slice(-3))expect(used.has(r.rewardOrder!)).toBe(false);
  expect(()=>validateRoutineData(d)).not.toThrow();
  const again=openSavedData(JSON.parse(JSON.stringify(d)),new Date(2026,10,7,20));
  expect(receiptsAside(again)).toBe(1);
  expect(again.handwritingReceipts).toHaveLength(d.handwritingReceipts!.length);
 });
});
