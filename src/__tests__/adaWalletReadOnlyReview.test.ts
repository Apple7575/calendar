jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../lib/screenTime',()=>({runScreenTimeAction:jest.fn(),syncRoutineRewards:jest.fn()}));
import AsyncStorage from '@react-native-async-storage/async-storage';
import {emptyData,emptyDay,getDay,type RoutineData} from '../lib/routineModel';
import {PROPOSED_MONEY_RATES,moneySummary} from '../lib/moneyRewards';
import {walletPenaltyDetails} from '../lib/walletPenaltyDetails';
import {timeWallet} from '../lib/timeWallet';
import {timeUseStatus} from '../lib/timeUseStatus';
import {runScreenTimeAction,syncRoutineRewards,type ScreenTimeStatus} from '../lib/screenTime';

const key='2026-11-11',now=new Date(2026,10,11,12).getTime(),at=new Date(now).toISOString();
function freeze<T>(value:T):T{
 if(value&&typeof value==='object'){Object.values(value).forEach(freeze);Object.freeze(value);}return value;
}
const native=(patch:Partial<ScreenTimeStatus>={})=>({supported:true,authorized:true,enabled:true,rewardMode:true,day:key,usingRewards:true,morningComplete:true,policyVersion:2,supportsUseGate:true,useGate:true,passMinutesLeft:0,grantedMinutes:30,consumedMinutes:0,locked:true,penaltyMinutes:60,debtMinutes:60,...patch} as ScreenTimeStatus);
function synthetic():RoutineData{
 const data=emptyData();data.days[key]={...emptyDay(),paid:{morning:10,words:20,gym:0}};
 data.focusPenalties=[{id:'penalty:a',timerId:'a',day:key,at,minutes:10,won:500}];
 data.emergencyUnlocks=[{id:'emergency:b',day:key,at,minutes:30,won:0,until:now,reason:'가짜 기록',order:1}];
 data.money={id:'synthetic-wallet',startedAt:at,rates:PROPOSED_MONEY_RATES,days:{},entries:[{id:'penalty:a',kind:'adjustment',amount:-500,at,note:'가짜 확정 차감'}]};
 return data;
}
beforeEach(()=>jest.clearAllMocks());

test('independent read-only review: repeated status/history reads preserve frozen native, cash ledger, time records and storage',()=>{
 const data=freeze(synthetic()),device=freeze(native()),before=JSON.stringify({data,device}),balance=moneySummary(data).balance;
 for(let i=0;i<3;i++){
  const history=walletPenaltyDetails(data,key,device),wallet=timeWallet(getDay(data,key),key,device,now),status=timeUseStatus(wallet,key,device,now);
  expect(history).toMatchObject({recordedMinutes:40,nativeMinutes:60,unexplainedMinutes:20,carriedMinutes:60,mismatch:true});
  expect(history.rows.map(row=>row.won)).toEqual([500,0]);
  expect(status).toMatchObject({on:true,totalMinutes:30,passLeft:0,gateReady:true});
  expect(wallet.available).toBe(0);expect(wallet.balance).toBe(30);
 }
 expect(JSON.stringify({data,device})).toBe(before);expect(moneySummary(data).balance).toBe(balance);
 expect(AsyncStorage.setItem).not.toHaveBeenCalled();expect(runScreenTimeAction).not.toHaveBeenCalled();expect(syncRoutineRewards).not.toHaveBeenCalled();
});

test('independent missing-value review: absent money is unknown while actual zero stays zero; an absent native aggregate never becomes zero',()=>{
 const data=synthetic();
 data.focusPenalties!.push({id:'penalty:missing-cash',timerId:'missing-cash',day:key,at,minutes:2,won:undefined as unknown as number});
 const frozen=freeze(data),before=JSON.stringify(frozen),device=freeze(native({penaltyMinutes:undefined,debtMinutes:undefined}));
 const details=walletPenaltyDetails(frozen,key,device);
 expect(details.rows.map(row=>row.won)).toEqual([500,null,0]);
 expect(details).toMatchObject({recordedMinutes:42,nativeMinutes:undefined,carriedMinutes:undefined,unexplainedMinutes:0,mismatch:false});
 expect(JSON.stringify(frozen)).toBe(before);expect(AsyncStorage.setItem).not.toHaveBeenCalled();
 expect(runScreenTimeAction).not.toHaveBeenCalled();expect(syncRoutineRewards).not.toHaveBeenCalled();
});
