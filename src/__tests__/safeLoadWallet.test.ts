import type {RoutineData} from '../lib/routineModel';
import {moneySummary,recordMoneyExpense} from '../lib/moneyRewards';
import {makeBackup,validateBackup} from '../lib/routineBackup';
import {openSavedData} from '../lib/safeLoad';
import {record} from './safeLoadLedger.fixture';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/**
 * S1-08 wallet follow-up (Ada, PM decision): setting a money line aside must never raise the balance. A spending line,
 * a line of unknown kind or a broken wallet day takes the whole wallet aside as one line. The lead's decision (11/7): a new
 * wallet then carries the old balance over in one line, so a debt does not vanish. An expense and its refund go together.
 */
const user='00000000-0000-4000-8000-000000000000',NOW=new Date('2026-11-07T12:00:00Z');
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
/** The three balances Ada checked: overspent like the lead's real wallet, exactly zero, and positive. */
const BALANCES=[-12700,0,1300];
const withBalance=(target:number)=>{const d=record(),now=moneySummary(d).balance;return now===target?d:recordMoneyExpense(d,'set-balance',now-target,'맞추기',new Date(2026,10,5,15));};
describe.each(WHOLE)('%s',(_,breakIt)=>{
 test.each(BALANCES)('with a balance of %i: the old wallet is kept aside as it was and the balance comes over exactly',target=>{
  const d:RoutineData=JSON.parse(JSON.stringify(withBalance(target)));expect(moneySummary(d).balance).toBe(target);
  breakIt(d);const saved=JSON.parse(JSON.stringify(d.money)),sum=moneySummary(d).balance;
  const opened=openSavedData(d,NOW);
  expect(whereOf(opened).filter(w=>w.startsWith('money'))).toEqual(['money']);
  expect(opened.setAside!.find(r=>r.where==='money')!.value).toEqual(saved);
  // The one exception where safe loading writes money: a single carried-over line equal to what the old entries add up to.
  expect(moneySummary(opened).balance).toBe(sum);
  expect(opened.money!.entries).toEqual(sum===0?[]:[{id:'w:carryover:1',kind:'carryover',amount:sum,at:NOW.toISOString(),note:'넘어온 잔액'}]);
  expect(moneySummary(opened).earned).toBe(0);expect(moneySummary(opened).spent).toBe(0);
  expect(opened.money!.rates).toEqual(saved.rates);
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
