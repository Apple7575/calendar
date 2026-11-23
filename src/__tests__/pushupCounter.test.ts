import {countPushup,emptyPushupCounter,type PushupPose} from '../lib/pushupCounter';
import {creditPushups,pushupMinutes} from '../lib/pushupReward';
import {earned,emptyData,getDay} from '../lib/routineModel';
import {rewardSyncExtras} from '../lib/focusPenalty';
import {walletRows} from '../lib/timeWallet';

const run=(...poses:PushupPose[])=>poses.reduce(countPushup,emptyPushupCounter).count;
test('counts a completed cycle and ignores a held pose',()=>{
 expect(run('up','up','between','down','down','down','between','up','up','up')).toBe(1);
});
test('rejects a dropped frame, incomplete sequence and starting from the floor',()=>{
 expect(run('up','up','down','out','up','up')).toBe(0);
 expect(run('up','up','down','down','out','up','up')).toBe(0);
 expect(run('down','down','up','up')).toBe(0);
});

test('redeems a completed set once and cannot exceed the daily wallet allowance',()=>{
 const rule={repsPerSet:10,minutesPerSet:5,dailyMinutes:15},key='2026-11-23';
 const empty=emptyData(),one=creditPushups(empty,key,'first',10,rule);
 expect(pushupMinutes(getDay(one,key))).toBe(5);
 expect(earned(getDay(one,key))).toBe(5);
 expect(walletRows(getDay(one,key),null)).toContainEqual(['카메라 푸쉬업',5]);
 expect(rewardSyncExtras(one,key,{supportsHandwritingRewards:true,supportsMinuteHandwriting:true}).handwriting).toBe(5);
 expect(creditPushups(one,key,'first',20,rule)).toBe(one);
 const remaining=creditPushups(one,key,'second',30,rule);
 expect(pushupMinutes(getDay(remaining,key))).toBe(15);
 expect(creditPushups(remaining,key,'third',10,rule)).toBe(remaining);
});
