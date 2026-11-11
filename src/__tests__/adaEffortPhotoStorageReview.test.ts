jest.mock('../lib/supabase',()=>({supabase:{}}));
import {emptyData,emptyDay,earned,getDay,type RoutineData} from '../lib/routineModel';
import {beginEffortPhoto,settleEffortPhoto,effortPhotoMinutes} from '../lib/effortPhoto';
import {makeBackup,openBackup} from '../lib/routineBackup';
import {openSavedData,validateRoutineData} from '../lib/safeLoad';
import {rewardSyncExtras} from '../lib/focusPenalty';
import {startMoneyRewards,PROPOSED_MONEY_RATES} from '../lib/moneyRewards';
import {reconcileCommitments,weeklyInterest} from '../lib/commitments';
const at=new Date(2026,10,11,10).getTime(),day='2026-11-11',owner='00000000-0000-4000-8000-000000000059';
const clone=<T>(v:T):T=>JSON.parse(JSON.stringify(v));
const roundTrip=(data:RoutineData)=>openBackup(clone(makeBackup(data,owner)),owner,new Date(at)).data;
const request={id:'audit',day,beforeHash:'a'.repeat(64),afterHash:'b'.repeat(64)};
const partial=()=>settleEffortPhoto(beginEffortPhoto(emptyData(),request,at),{id:'audit',stage:'partial'},at);
test('new cross check: backup keeps photo deduplication and partial payout unchanged',()=>{
 const data=partial(),restored=roundTrip(data);
 expect(restored).toEqual(clone(data));expect(effortPhotoMinutes(restored,day)).toBe(5);
 expect(settleEffortPhoto(restored,{id:'audit',stage:'complete'},at)).toBe(restored);
 expect(()=>beginEffortPhoto(restored,{...request,id:'audit-reused'},at)).toThrow('이미 쓴');
});
test.each([false,true])('review blocker: saved daily photo bonus can exceed its payout ledger (no rows=%s)',withoutRows=>{
 const data=withoutRows?{...emptyData(),days:{[day]:emptyDay()}}:partial();
 data.days[day].bonus={...data.days[day].bonus,effortPhoto:10};
 const opened=roundTrip(openSavedData(data,new Date(at)));
 expect(()=>validateRoutineData(opened)).not.toThrow();
 expect(effortPhotoMinutes(opened,day)).toBe(withoutRows?0:5);
 expect(earned(getDay(opened,day))).toBe(10);
 // Native sync correctly reads the ledger, but earned() (also used by interest) reads the stale bonus instead.
 expect(rewardSyncExtras(opened,day,{supportsHandwritingRewards:true,supportsMinuteHandwriting:true}).handwriting).toBe(withoutRows?0:5);
 const wallet=startMoneyRewards({...opened,interestSince:day,playLog:{rows:[],coverage:[],consumed:{[day]:0}}},day,'synthetic-wallet',PROPOSED_MONEY_RATES,new Date(at));
 const settled=reconcileCommitments(wallet,new Date(2026,10,12,4).getTime());
 expect(weeklyInterest(settled,day).days[0]).toMatchObject({unusedMinutes:10,won:300});
});
test('quarantined photo deduplication blocks new reservations without restoring a payout',()=>{
 const data=partial();data.effortPhotos!.attempts[0].minutes=10;
 const opened=roundTrip(openSavedData(data,new Date(at)));
 expect(opened.setAside!.some(row=>row.where.startsWith('effortPhotos'))).toBe(true);
 expect(()=>beginEffortPhoto(opened,{id:'new',day,beforeHash:'c'.repeat(64),afterHash:'d'.repeat(64)},at)).toThrow('추가 지급은 잠시 멈춰');
});
