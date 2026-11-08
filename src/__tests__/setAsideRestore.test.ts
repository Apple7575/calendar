// 아이디어 #67(BL-86): 따로 둔 기록을 쉬운 말로 보여 주고, 지금 코드로 맞는 줄만 되살린다. 가짜 기록만 쓴다.
jest.mock('../lib/supabase',()=>({supabase:{}}));
import {openSavedData,setAsideCount} from '../lib/safeLoad';
import {moneySummary} from '../lib/moneyRewards';
import {earned,getDay,type RoutineData} from '../lib/routineModel';
import {asideSummary,planRestore,SET_ASIDE_NOTICE} from '../lib/setAsideRestore';
import {record} from './safeLoadLedger.fixture';

const now=new Date('2026-11-08T03:00:00.000Z'),later=new Date('2026-11-09T03:00:00.000Z');
const clone=<T,>(v:T):T=>JSON.parse(JSON.stringify(v));
const minutes=(d:RoutineData)=>Object.keys(d.days).reduce((n,k)=>n+earned(getDay(d,k)),0);
/** A receipt broken on disk, opened by safe loading. The last one has no later receipt to take with it. */
function brokenReceipt(i=record().handwritingReceipts!.length-1){
 const original=record(),broken=clone(original),k=broken.handwritingReceipts![i].day;
 broken.handwritingReceipts![i].lines=['x'];
 return {original,k,i,opened:openSavedData(broken,now)};
}
/** The same, but the set-aside receipt now passes (as if an older build had refused a line today's code accepts). */
function fixable(at?:number){
 const b=brokenReceipt(at);
 const opened=clone(b.opened);
 const row=opened.setAside!.find(r=>r.where.startsWith('handwritingReceipts['))!;
 row.value=b.original.handwritingReceipts![b.i];
 return {...b,opened};
}

test('the summary names each set-aside line in plain words with its day, and leaves out the old-total notes',()=>{
 const {opened,k}=brokenReceipt();
 const [, m, d]=k.split('-').map(Number);
 expect(setAsideCount(opened)).toBeGreaterThan(1);
 expect(asideSummary(opened)).toEqual([`${m}월 ${d}일 사진 영수증 1장`]);
 expect(asideSummary(record())).toEqual([]);
});

test('a line today\'s code accepts comes back, and the day earns what was saved, never more',()=>{
 const {original,opened}=fixable();
 expect(minutes(opened)).toBeLessThan(minutes(original));
 const plan=planRestore(opened,later);
 expect(plan.back).toBe(1);expect(plan.stay).toBe(0);
 expect(plan.next.handwritingReceipts).toHaveLength(original.handwritingReceipts!.length);
 expect(minutes(plan.next)).toBe(minutes(original));
 expect(moneySummary(plan.next).balance).toBe(moneySummary(opened).balance);
 expect(setAsideCount(plan.next)).toBe(0);
 expect(asideSummary(plan.next)).toEqual([]);
});

test('a line that is still broken stays aside with its first date, and nothing else changes',()=>{
 const {opened}=brokenReceipt();
 const plan=planRestore(opened,later);
 expect(plan.back).toBe(0);expect(plan.stay).toBe(1);
 expect(plan.next).toBe(opened);
});

test('wallet lines are never put back (the balance was already carried over)',()=>{
 const {opened}=fixable();
 const withWallet=clone(opened);
 withWallet.setAside!.push({at:now.toISOString(),where:'money.entries[3]',value:{id:'old',kind:'reward',amount:500}},{at:now.toISOString(),where:'money',value:{entries:[],days:{}}});
 const plan=planRestore(withWallet,later);
 expect(plan.back).toBe(1);expect(plan.stay).toBe(2);
 expect(moneySummary(plan.next).balance).toBe(moneySummary(opened).balance);
 expect(plan.next.setAside!.map(r=>r.where)).toEqual(['money.entries[3]','money']);
 expect(plan.next.setAside!.every(r=>r.at===now.toISOString())).toBe(true);
});

test('a line whose place is already taken (same id in the list) stays aside instead of making a copy',()=>{
 const {opened,original,i}=fixable();
 const taken=clone(opened);
 taken.handwritingReceipts!.push(clone(original.handwritingReceipts![i]));
 const plan=planRestore(taken,later);
 expect(plan.back).toBe(0);expect(plan.stay).toBe(1);
 expect(plan.next).toBe(taken);
});

test('a receipt broken mid-list takes later ones and the ramp aside, and they all come back together',()=>{
 const {original,opened}=fixable(3);
 expect(opened.setAside!.some(r=>r.where==='focusRamp')).toBe(true);
 const plan=planRestore(opened,later);
 expect(plan.stay).toBe(0);
 expect(plan.next.handwritingReceipts).toEqual(original.handwritingReceipts);
 expect(plan.next.focusRamp).toEqual(original.focusRamp);
 expect(minutes(plan.next)).toBe(minutes(original));
 expect(asideSummary(opened).some(line=>line.includes('집중 단계'))).toBe(true);
});

test('a line that would be paid again by the wallet check cancels the restore',()=>{
 const {opened,original}=fixable(3);
 const paid=original.handwritingReceipts![3];
 expect(opened.money!.entries.some(e=>e.id==='focus:'+paid.id)).toBe(true);
 const carried=clone(opened);
 carried.money!.entries=carried.money!.entries.filter(e=>e.id!=='focus:'+paid.id);
 const plan=planRestore(carried,later);
 expect(plan.back).toBe(0);
 expect(plan.next).toBe(carried);
});

test('a timer or draft set aside is not started again',()=>{
 const {opened}=fixable();
 const held=clone(opened);
 delete held.bookTimer;
 held.setAside!.push({at:now.toISOString(),where:'bookTimer',value:{phase:'focus',endsAt:1,remaining:1}});
 const plan=planRestore(held,later);
 expect(plan.back).toBe(1);expect(plan.stay).toBe(1);
 expect(plan.next.bookTimer).toBeUndefined();
});

test('a line kept under a name like constructor or __proto__ is listed, not a crash',()=>{
 const d={...record(),setAside:[{at:now.toISOString(),where:'constructor',value:1},{at:now.toISOString(),where:'__proto__',value:{}}]};
 expect(asideSummary(d)).toEqual(['기록 2개']);
});

test('until Paul answers, the notice lives in settings only',()=>{
 expect(SET_ASIDE_NOTICE).toBe('settings');
});
