import {emptyData, earned, getDay, routineDay, withDay, type RoutineData} from '../lib/routineModel';
import {moneySummary, PROPOSED_MONEY_RATES, reconcileMoneyRewards, recordMoneyExpense, startMoneyRewards} from '../lib/moneyRewards';
import {dayPromise, reconcileCommitments, setTomorrowPromise, weeklyInterest} from '../lib/commitments';
import {claimFocusPlan} from '../lib/focusRamp';
import {settleBookTimer, startBookTimer, takeEarnedBreak} from '../lib/bookStudy';
import {focusBreakPayouts} from '../lib/focusBreakReward';
import {makeBackup, openBackup} from '../lib/routineBackup';
import {openSavedData, validateRoutineData} from '../lib/safeLoad';
import {rewardSyncExtras} from '../lib/focusPenalty';
import {AUDIT_OWNER as OWNER, jsonCopy} from './build59DataSafety.fixture';

jest.mock('../lib/supabase', () => ({supabase:{}}));
const DAY = '2026-11-10', NEXT = '2026-11-11';
const at = (day:number,hour:number,minute=0) => new Date(2026,10,day,hour,minute).getTime();
const native = {supportsHandwritingRewards:true,supportsMinuteHandwriting:true,supportsSpeakingRewards:true,supportsPromiseRewards:true};
const backup = (data:RoutineData, now:number) => openBackup(jsonCopy(makeBackup(data, OWNER)), OWNER, new Date(now)).data;

function rewardedDay():RoutineData {
  let data = startMoneyRewards(emptyData(), '2026-11-09', 'audit-wallet', PROPOSED_MONEY_RATES, new Date(at(9,8)));
  data = setTomorrowPromise(data, '2026-11-09', '09:00', at(9,20));
  data = claimFocusPlan(data, 'audit-plan', '가짜 공부', '가짜 한 문제', at(10,9));
  data = startBookTimer(data, 'audit-run', '가짜 공부', at(10,9), 120, 'output');
  data = takeEarnedBreak(data, at(10,9,2));
  data = reconcileCommitments(data, at(10,9,3));
  // Synthetic phone coverage: no play minutes used. This is not a device call.
  return {...data,playLog:{rows:[],coverage:[],consumed:{[DAY]:0}},interestSince:DAY};
}

function keepWalletAside(data:RoutineData, now:number):RoutineData {
  // An invalid expense kind preserves a known integer balance and takes the wallet aside whole.
  const broken = jsonCopy(data);
  broken.money!.entries.push({id:'audit-bad-expense',kind:'broken' as 'expense',amount:-100,at:new Date(now).toISOString(),note:'가짜 손상'});
  const balance = moneySummary(broken).balance, savedWallet = jsonCopy(broken.money);
  const opened = openSavedData(broken, new Date(now));
  expect(opened.setAside!.filter(row => row.where === 'money')).toEqual([{at:new Date(now).toISOString(),where:'money',value:savedWallet}]);
  expect(moneySummary(opened).balance).toBe(balance);
  expect(opened.money!.entries.every(entry => entry.kind === 'carryover')).toBe(true);
  expect(() => validateRoutineData(opened)).not.toThrow();
  return opened;
}

describe('BL-11: wallet kept aside after promise, interest and rest rewards', () => {
  test.each([-6000,0,5000])('04:00, restart and a second day preserve balance %i and never pay a closed source twice', target => {
    let data = rewardedDay();
    expect(dayPromise(data, DAY).status).toBe('kept');
    expect(getDay(data, DAY).bonus).toMatchObject({promise:10,focusBreak:2});
    expect(focusBreakPayouts(data)).toHaveLength(1);
    data = reconcileCommitments(data, at(11,4));
    const interest = weeklyInterest(data, DAY).days.find(day => day.dayKey === DAY)!;
    expect(interest.won).toBeGreaterThan(0);
    expect(data.money!.entries.some(entry => entry.id === `promise:${DAY}`)).toBe(true);
    expect(data.money!.entries.some(entry => entry.id === `interest:${DAY}`)).toBe(true);
    expect(data.money!.entries.some(entry => entry.id.startsWith('focus-break:'))).toBe(true);
    // Seed is synthetic test balance only; production rates and rules are untouched.
    const delta = target + 100 - moneySummary(data).balance;
    if (delta > 0) data = {...data,money:{...data.money!,entries:[...data.money!.entries,{id:'audit-seed',kind:'reward',amount:delta,at:new Date(at(11,4)).toISOString(),note:'가짜 시작 잔액'}]}};
    if (delta < 0) data = recordMoneyExpense(data, 'audit-spend', -delta, '가짜 잔액 맞추기', new Date(at(11,4)));
    const opened = keepWalletAside(data, at(11,4));
    expect(moneySummary(opened).balance).toBe(target);
    const oldDay = jsonCopy(getDay(opened, DAY)), payouts = jsonCopy(opened.focusBreakPayouts), promises = jsonCopy(opened.dayPromises), interests = jsonCopy(opened.interestDays);
    const restored = backup(opened, at(11,4,1));
    let next = reconcileCommitments(restored, at(11,5));
    next = reconcileMoneyRewards(next, next, NEXT, new Date(at(11,5)));
    next = settleBookTimer(next, at(11,5));
    expect(routineDay(new Date(at(11,3,59)))).toBe(DAY);
    expect(routineDay(new Date(at(11,4)))).toBe(NEXT);
    expect(moneySummary(next).balance).toBe(target);
    expect(getDay(next, DAY)).toEqual(oldDay);
    expect(next.focusBreakPayouts).toEqual(payouts);
    expect(next.dayPromises).toEqual(promises);
    expect(next.interestDays).toEqual(interests);
    expect(earned(getDay(next, NEXT))).toBe(0);
    expect(rewardSyncExtras(next, NEXT, native)).toMatchObject({promise:0,handwriting:0});
    next = backup(next, at(12,4));
    next = reconcileCommitments(next, at(12,4));
    expect(moneySummary(next).balance).toBe(target);
    expect(next.money!.entries.filter(entry => entry.kind !== 'carryover')).toEqual([]);
    expect(openSavedData(next, new Date(at(12,4)))).toBe(next);
    expect(reconcileCommitments(next, at(12,5))).toBe(next);
    expect(next.setAside).toEqual(opened.setAside);
  });

  test('wallet kept aside before 04:00 pays only the newly due interest, once', () => {
    const opened = keepWalletAside(rewardedDay(), at(10,23));
    const before = moneySummary(opened).balance;
    expect(reconcileCommitments(opened, at(11,3,59))).toBe(opened);
    const settled = reconcileCommitments(backup(opened, at(11,4)), at(11,4));
    const due = weeklyInterest(settled, DAY).days.find(day => day.dayKey === DAY)!.won;
    expect(due).toBeGreaterThan(0);
    expect(moneySummary(settled).balance).toBe(before + due);
    expect(settled.money!.entries.filter(entry => entry.kind === 'reward').map(entry => entry.id)).toEqual([`interest:${DAY}`]);
    expect(reconcileCommitments(backup(settled, at(11,5)), at(11,5))).toEqual(settled);
  });

  test('a new legitimate reward after carryover is paid once, without replaying yesterday', () => {
    const opened = keepWalletAside(reconcileCommitments(rewardedDay(), at(11,4)), at(11,4));
    const before = moneySummary(opened).balance;
    const baseline = reconcileMoneyRewards(opened, opened, NEXT, new Date(at(11,8)));
    const done = withDay(baseline, NEXT, day => ({...day,paid:{...day.paid,morning:5}}));
    const paid = reconcileMoneyRewards(baseline, done, NEXT, new Date(at(11,8)));
    expect(moneySummary(paid).balance).toBe(before + opened.money!.rates.morningMin);
    expect(reconcileMoneyRewards(paid, paid, NEXT, new Date(at(11,9)))).toBe(paid);
    expect(backup(paid, at(11,9)).money).toEqual(paid.money);
  });
});
