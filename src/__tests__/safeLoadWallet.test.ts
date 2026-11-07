import type {RoutineData} from '../lib/routineModel';
import {moneySummary} from '../lib/moneyRewards';
import {makeBackup,validateBackup} from '../lib/routineBackup';
import {openSavedData} from '../lib/safeLoad';
import {record} from './safeLoadLedger.fixture';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/**
 * S1-08 wallet follow-up (Ada, PM decision): setting a money line aside must never raise the balance. A spending line,
 * a line of unknown kind or a broken wallet day takes the whole wallet aside as one line; no correcting entry is written.
 * An expense and its refund go together.
 */
const user='00000000-0000-4000-8000-000000000000';
const firstExpense=(d:RoutineData)=>d.money!.entries.find(e=>e.kind==='expense')!;
const refundOf=(d:RoutineData)=>d.money!.entries.find(e=>e.kind==='refund')!;
const whereOf=(d:RoutineData)=>(d.setAside??[]).map(r=>r.where.replace(/\[\d+\]/g,'[]').replace(/\d{4}-\d{2}-\d{2}/g,'<day>'));

const WHOLE:[string,(d:RoutineData)=>void][]=[
 ['the first expense amount set to 0',d=>{firstExpense(d).amount=0;}],
 ['the first expense kind set to zzz',d=>{(firstExpense(d) as any).kind='zzz';}],
 ['a refund raised by 1',d=>{refundOf(d).amount+=1;}],
 ['a refunded expense lowered by 1 (case 5)',d=>{firstExpense(d).amount-=1;}],
 ['a wallet day broken',d=>{const k=Object.keys(d.money!.days)[0];(d.money!.days[k] as any).rates='x';}],
];
describe.each(WHOLE)('%s',(_,breakIt)=>{
 test('takes the whole wallet aside, as it was, and never raises the balance',()=>{
  const d=record(),before=moneySummary(d).balance;breakIt(d);const saved=JSON.parse(JSON.stringify(d.money));
  const opened=openSavedData(d);
  expect(opened.money).toBeUndefined();
  expect(whereOf(opened).filter(w=>w.startsWith('money'))).toEqual(['money']);
  expect(opened.setAside!.find(r=>r.where==='money')!.value).toEqual(saved);
  expect(moneySummary(opened).balance).toBeLessThanOrEqual(Math.max(0,before));
  expect(()=>validateBackup(makeBackup(opened,user),user)).not.toThrow();
 });
});

test('a broken reward line alone is set aside and the wallet stays, lower by at most that line',()=>{
 const d=record(),before=moneySummary(d).balance,reward=d.money!.entries.find(e=>e.kind==='reward')!;
 (reward as any).amount=1.5;
 const opened=openSavedData(d);
 expect(opened.money).toBeDefined();expect(whereOf(opened)).toEqual(['money.entries[]']);
 expect(moneySummary(opened).balance).toBeLessThanOrEqual(before);
 expect(()=>validateBackup(makeBackup(opened,user),user)).not.toThrow();
});

test('the last money line broken (case 4) keeps the balance from rising',()=>{
 const d=record(),before=moneySummary(d).balance;d.money!.entries[d.money!.entries.length-1].amount=0;
 const opened=openSavedData(d);
 expect(moneySummary(opened).balance).toBeLessThanOrEqual(before);
 expect(()=>validateBackup(makeBackup(opened,user),user)).not.toThrow();
});
