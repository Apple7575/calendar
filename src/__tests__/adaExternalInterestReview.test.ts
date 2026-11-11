jest.mock('../lib/supabase',()=>({supabase:{}}));
import {emptyData,getDay,earned,type RoutineData} from '../lib/routineModel';
import {startMoneyRewards,PROPOSED_MONEY_RATES,moneySummary} from '../lib/moneyRewards';
import {registerSpeakingImport} from '../lib/speakingImport';
import {externalSpeakingMinutes} from '../lib/speaking';
import {reconcileCommitments,weeklyInterest} from '../lib/commitments';
import {openSavedData} from '../lib/safeLoad';
import {makeBackup,openBackup} from '../lib/routineBackup';
const day='2026-11-10',at=new Date(2026,10,10,12).getTime(),next=new Date(2026,10,11,4).getTime(),owner='00000000-0000-4000-8000-000000000059';
const clone=<T>(v:T):T=>JSON.parse(JSON.stringify(v));
function pasted():RoutineData{
 let data=startMoneyRewards(emptyData(),day,'audit-wallet',PROPOSED_MONEY_RATES,new Date(at));
 data=registerSpeakingImport(data,{id:'audit-gpt',language:'ja',mode:'own',lines:[{fingerprint:'synthetic-mark',chars:3000}]},at);
 return {...data,interestSince:day,playLog:{rows:[],coverage:[],consumed:{[day]:0}}};
}
test('new cross check: backup preserves external exclusion before 04:00 and settlement remains idempotent',()=>{
 const data=pasted(),restored=openBackup(clone(makeBackup(data,owner)),owner,new Date(next)).data;
 expect(earned(getDay(restored,day))).toBe(15);expect(externalSpeakingMinutes(restored,day)).toBe(15);
 const settled=reconcileCommitments(restored,next);
 expect(weeklyInterest(settled,day).days[0]).toMatchObject({unusedMinutes:15,won:0});
 expect(moneySummary(settled).balance).toBe(0);expect(reconcileCommitments(settled,next+60000)).toBe(settled);
});
test('review blocker: quarantining an unrelated bad import number restores interest on excluded external time',()=>{
 const data=pasted();data.speakingImports![0].confirmedChars=-1;
 const opened=openSavedData(clone(data),new Date(at));
 const restored=openBackup(clone(makeBackup(opened,owner)),owner,new Date(next)).data;
 expect(restored.setAside!.some(row=>row.where==='speakingImports[0]')).toBe(true);
 expect(earned(getDay(restored,day))).toBe(15);expect(externalSpeakingMinutes(restored,day)).toBe(0);
 // Synthetic calculation only. This characterizes the undesired result; no payment or device API exists here.
 const settled=reconcileCommitments(restored,next);
 expect(weeklyInterest(settled,day).days[0]).toMatchObject({unusedMinutes:15,won:300});
 expect(moneySummary(settled).balance).toBe(300);
});
