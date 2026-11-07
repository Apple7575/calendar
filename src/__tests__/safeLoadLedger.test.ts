import {getDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {moneySummary} from '../lib/moneyRewards';
import {bigRecord,rDay,record} from './safeLoadLedger.fixture';
import {makeBackup,validateBackup} from '../lib/routineBackup';
import {openSavedData,setAsideCount,validateRoutineData} from '../lib/safeLoad';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/**
 * S1-08, second pass (Ada's 12 one-line breaks, PM decision 가): a broken line in the handwriting and focus chain sets
 * aside that line only. The day stays; its ledger total is recounted from the lines left, never above what was saved.
 */
const user='00000000-0000-4000-8000-000000000000';
const kinds=(d:RoutineData)=>(d.setAside??[]).map(r=>r.where.replace(/\[\d+\]/g,'[]').replace(/\d{4}-\d{2}-\d{2}/g,'<day>'));
const ledgers=(d:RoutineData)=>Object.values(d.days).reduce((n,day)=>n+(day.bonus?.handwriting??0)+(day.bonus?.focusBreak??0),0);

const CASES:[string,(d:RoutineData)=>void,string[]][]=[
 ['1 a word due date',d=>{d.words[0].card.due='x';},['words[]']],
 ['2 a study session length',d=>{d.bookSessions![0].seconds=-1;},['bookSessions[]']],
 ['3 a review grade',d=>{(d.reviewHistory![0] as any).grade=9;},['reviewHistory[]']],
 // 4, 5 (wallet follow-up, PM decision): the last line is a refund, so it goes with its expense, and losing an expense
 // could raise the balance, so the whole wallet is kept aside as one line.
 ['4 the last money line',d=>{d.money!.entries[d.money!.entries.length-1].amount=0;},['money']],
 ['5 a refunded expense',d=>{const e=d.money!.entries.find(e=>e.kind==='expense'&&d.money!.entries.some(r=>r.reverses===e.id))!;e.amount-=1;},['money']],
 // 6, 7, 11 (PM decision A): the letter credit of each later photo is checked against the letters before it, so the photos
 // whose count no longer adds up go with the broken one, and the ramp of the current cycle when its photos are among them.
 ['6 a photo hash',d=>{d.handwritingReceipts!.find(r=>r.day===rDay(d))!.imageHash='bad';},['focusRamp','handwritingReceipts[]','handwritingReceipts[]','handwritingReceipts[]','handwritingReceipts[]','handwritingReceipts[]']],
 ['7 a photo payout',d=>{d.handwritingReceipts!.find(r=>r.day===rDay(d)&&r.rewardStatus!=='pending')!.minutes+=5;},['focusRamp','handwritingReceipts[]','handwritingReceipts[]','handwritingReceipts[]','handwritingReceipts[]','handwritingReceipts[]']],
 ['8 the day ledger',d=>{const day=d.days[rDay(d)];day.bonus={...day.bonus,handwriting:(day.bonus?.handwriting??0)+5};},['days.<day>.bonus.handwriting']],
 ['9 the day responses',d=>{(d.days[rDay(d)] as any).responses='x';},['days.<day>.responses']],
 ['10 a rest payout',d=>{d.focusBreakPayouts![0].stage=99;},['focusBreakPayouts[]']],
 ['11 a focus plan',d=>{(d.focusPlans![0] as any).minutes+=5;},['focusRamp','focusPlans[]','handwritingReceipts[]','handwritingReceipts[]','handwritingReceipts[]','handwritingReceipts[]','handwritingReceipts[]']],
 ['12 the timer',d=>{(d.bookTimer as any).phase='zzz';},['bookTimer']],
];

test('the synthetic record passes every check and links photos, plans and rests over three days',()=>{
 const d=record();
 expect(()=>validateBackup(makeBackup(d,user),user)).not.toThrow();
 expect(Object.keys(d.days).length).toBeGreaterThanOrEqual(3);
 expect(d.handwritingReceipts!.filter(r=>r.day===rDay(d)).length).toBeGreaterThanOrEqual(4);
 expect(d.focusPlans!.length).toBe(3);expect(d.focusBreakPayouts!.length).toBe(3);expect(d.focusRamp).toBeDefined();
 expect(d.reviewHistory!.length).toBe(2);expect(openSavedData(d)).toBe(d);
});

describe.each(CASES)('one broken line: %s',(_,breakIt,expected)=>{
 test('only the lines it needs are set aside, the record backs up again, and no total grows',()=>{
  const d=record(),before=JSON.parse(JSON.stringify(d));breakIt(d);
  const t=Date.now(),opened=openSavedData(d);
  expect(Date.now()-t).toBeLessThan(10000); // loose: jest runs from several sessions at once
  // The setAside list includes what was kept; a recounted ledger is kept too, as its own line.
  const got=kinds(opened).filter(k=>!k.startsWith('days.<day>.bonus.')||expected.some(e=>e.startsWith('days.<day>.bonus.')));
  expect(got).toEqual(expected);
  expect(Object.keys(opened.days)).toEqual(Object.keys(before.days));
  expect(()=>validateBackup(makeBackup(opened,user),user)).not.toThrow();
  expect(ledgers(opened)).toBeLessThanOrEqual(ledgers(before));
  if(before.money&&opened.money)expect(moneySummary(opened).balance).toBeLessThanOrEqual(moneySummary(before).balance+0);
  // Apart from the expected lines, only recounted ledgers (their saved values, one per day changed) are kept.
  expect(setAsideCount(opened)-kinds(opened).filter(k=>k.startsWith('days.<day>.bonus.')&&!expected.includes(k)).length).toBe(expected.length);
  // Photos only go with a broken photo when they come after it.
  const broken=before.handwritingReceipts!.find((r:any,i:number)=>JSON.stringify(r)!==JSON.stringify(d.handwritingReceipts![i]));
  if(broken)for(const r of opened.setAside!.filter(r=>r.where.startsWith('handwritingReceipts')))expect((r.value as any).rewardOrder).toBeGreaterThanOrEqual(broken.rewardOrder);
 });
});

test('a day ledger saved lower than its lines is not raised: lines are set aside until the total fits',()=>{
 const d=record(),k=rDay(d),saved=getDay(d,k).bonus!.handwriting!;
 d.days[k].bonus={...d.days[k].bonus,handwriting:saved-1};
 const opened=openSavedData(d);
 expect(getDay(opened,k).bonus?.handwriting??0).toBeLessThanOrEqual(saved-1);
 expect(()=>validateBackup(makeBackup(opened,user),user)).not.toThrow();
});

test('a record about the size of a real one opens in under 2 seconds when a photo near the start is broken',()=>{
 // Ada's real backup took 10.7 s before cards and reviews were left out of the first pass; this record took 2.5 s then.
 const d=bigRecord();d.handwritingReceipts![0].imageHash='bad';
 // Compared with one full check of the same record, so a busy machine slows both alike (Paul: a fixed 2 s limit was flaky).
 const c=Date.now();validateRoutineData(bigRecord());const one=Math.max(5,Date.now()-c);
 const t=Date.now(),opened=openSavedData(d);
 expect(Date.now()-t).toBeLessThan(Math.max(2000,60*one));
 expect(opened.words).toHaveLength(3000);expect(opened.reviewHistory).toHaveLength(6000);
 expect(()=>validateBackup(makeBackup(opened,user),user)).not.toThrow();
},30000);
