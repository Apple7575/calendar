jest.mock('../lib/supabase',()=>({supabase:{}}));
import {emptyData,getDay,earned,routineDay,type RoutineData} from '../lib/routineModel';
import {registerSpeakingImport,speakingImportCredit} from '../lib/speakingImport';
import {openSavedData} from '../lib/safeLoad';
import {makeBackup,openBackup} from '../lib/routineBackup';
import {startMoneyRewards,PROPOSED_MONEY_RATES,moneySummary} from '../lib/moneyRewards';
import {rewardSyncExtras} from '../lib/focusPenalty';

const now=new Date(2026,10,11,12),key=routineDay(now),owner='00000000-0000-4000-8000-000000000059';
const clone=<T>(x:T):T=>JSON.parse(JSON.stringify(x));
const oldLine={fingerprint:'ada-already-paid',chars:3000};
function paidThenQuarantined(){
 let data=startMoneyRewards(emptyData(),key,'synthetic-wallet',PROPOSED_MONEY_RATES,now);
 data=registerSpeakingImport(data,{id:'ada-paid',language:'ja',mode:'own',lines:[oldLine]},now.getTime());
 expect(getDay(data,key).bonus?.speaking).toBe(15);
 data.speakingImports![0].confirmedChars=-1;
 const raw=clone(data.speakingImports![0]),opened=openSavedData(data,now);
 return {raw,opened};
}
function freeze<T>(value:T):T{
 if(value&&typeof value==='object'){for(const child of Object.values(value))freeze(child);Object.freeze(value);}
 return value;
}
const native={supportsHandwritingRewards:true,supportsMinuteHandwriting:true,supportsSpeakingRewards:true};

test('Leo fix verification: three backup hops and next-day retries preserve quarantined bytes and every existing payout ledger',()=>{
 const {raw,opened}=paidThenQuarantined();let data:RoutineData=opened;
 const aside=clone(opened.setAside),days=clone(opened.days),wallet=clone(opened.money);
 for(let hop=0;hop<3;hop++)data=openBackup(clone(makeBackup(data,owner)),owner,now).data;
 const before=JSON.stringify(data),frozen=freeze(data),sync=rewardSyncExtras(frozen,key,native);
 for(const when of [now.getTime(),now.getTime()+86400000]){
  // Same content under a new ID, and the old ID with different content, are both retries.
  expect(registerSpeakingImport(frozen,{id:'ada-retry',language:'ja',mode:'own',lines:[oldLine]},when)).toBe(frozen);
  expect(registerSpeakingImport(frozen,{id:'ada-paid',language:'ja',mode:'own',lines:[{fingerprint:'different-content',chars:1}]},when)).toBe(frozen);
 }
 expect(frozen.setAside).toEqual(aside);
 expect(frozen.setAside).toContainEqual({at:now.toISOString(),where:'speakingImports[0]',value:raw});
 expect(frozen.speakingImports).toEqual([]);expect(frozen.days).toEqual(days);expect(frozen.money).toEqual(wallet);
 expect(moneySummary(frozen).balance).toBe(0);expect(earned(getDay(frozen,key))).toBe(15);
 expect(rewardSyncExtras(frozen,key,native)).toEqual(sync);
 expect(JSON.stringify(frozen)).toBe(before);
});

test('Leo fix verification: mixed stale and genuinely new content credits only the new character and does not replay a paid step',()=>{
 const {raw,opened}=paidThenQuarantined(),saved=clone(opened);
 const mixed=[oldLine,{fingerprint:'ada-fresh-one-character',chars:1}];
 const preview=speakingImportCredit(opened,mixed,'ja',now.getTime());
 expect(preview).toMatchObject({lines:[mixed[1]],credited:1,paid:0,minutes:0});
 const next=registerSpeakingImport(opened,{id:'ada-new-one-character',language:'ja',mode:'own',lines:mixed},now.getTime());
 expect(getDay(next,key).bonus?.speaking).toBe(15);
 expect(getDay(next,key).speakingRewards!.steps).toBe(getDay(opened,key).speakingRewards!.steps);
 expect(next.speakingImports!.map(row=>row.fingerprints)).toEqual([['ada-fresh-one-character']]);
 expect(next.setAside).toEqual(saved.setAside);expect(next.setAside![0].value).toEqual(raw);
 expect(next.money).toEqual(saved.money);expect(rewardSyncExtras(next,key,native)).toEqual(rewardSyncExtras(opened,key,native));
 expect(opened).toEqual(saved);
 // Large fresh content/daily cap behavior is intentionally reviewed from Paul's independent audit, not reimplemented here.
});
