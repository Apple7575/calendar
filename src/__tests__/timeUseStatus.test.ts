import {emptyDay} from '../lib/routineModel';
import {timeWallet} from '../lib/timeWallet';
import {timeUseStatus as shipped} from '../lib/timeUseStatus';
/** 11/19: 빌드 70은 관문을 숨긴다(GATE_ENABLED=false). 아래 예전 관문 검사는 다시 켤 때를 위해 true로 불러 그대로 둔다. */
const load=(enabled:boolean):typeof shipped=>{let f:any;jest.isolateModules(()=>{jest.doMock('../lib/useGate',()=>({GATE_ENABLED:enabled}));f=require('../lib/timeUseStatus').timeUseStatus;});return f;};
const timeUseStatus=load(true);
const key='2026-11-11',now=new Date(2026,10,11,12).getTime();
const day={...emptyDay(),paid:{morning:10,words:20,gym:0}};
const base:any={supported:true,authorized:true,enabled:true,rewardMode:true,day:key,morningComplete:true,policyVersion:2,usingRewards:true,supportsUseGate:true,useGate:true,passMinutesLeft:0,grantedMinutes:30,consumedMinutes:0,locked:true};
const view=(patch={})=>{const native={...base,...patch};return timeUseStatus(timeWallet(day,key,native,now),key,native,now)};
test('ON with no pass preserves total balance and describes the closed gate',()=>{
 expect(view()).toMatchObject({on:true,totalMinutes:30,passLeft:0,gateReady:true,access:'입장 체크 전 · 제한 앱 잠김'});
});
test('a pass is separate from total balance and never promises more than the balance',()=>{
 expect(view({passMinutesLeft:10,locked:false})).toMatchObject({totalMinutes:30,passLeft:10,access:'제한 앱 열림'});
 expect(view({passMinutesLeft:10,grantedMinutes:3})).toMatchObject({totalMinutes:3,passLeft:3});
});
test('ON with exhausted balance is a stale setting, not available minutes or a gate invitation',()=>{
 expect(view({consumedMinutes:30,passMinutesLeft:10})).toMatchObject({on:true,totalMinutes:0,passLeft:0,gateReady:false,access:'잔액 0분 · 제한 앱 잠김'});
});
test.each([{sleepLocked:true},{focusUntil:now+60000},{priorityRequired:true,priorityComplete:false},{morningComplete:false}])('another lock does not invite a useless gate action: %j',patch=>{
 expect(view(patch).gateReady).toBe(false);
});
test('a rest can be open without a pass; it is not described as gate waiting',()=>{
 expect(view({locked:false})).toMatchObject({gateReady:false,passLeft:0,access:'제한 앱 열림'});
});
test('OFF, disconnected, unknown and stale native states do not claim apps are open',()=>{
 expect(view({usingRewards:false})).toMatchObject({on:false,access:'시간 사용 설정 꺼짐 · 제한 앱 잠김'});
 expect(view({enabled:false,locked:false})).toMatchObject({on:false,gateReady:false,access:'제한 앱 연결 전'});
 expect(view({day:'2026-11-10',locked:false})).toMatchObject({on:false,gateReady:false,access:'오늘 기기 상태 확인 중'});
 expect(view({locked:undefined})).toMatchObject({gateReady:false,access:'기기 잠금 상태 확인 중'});
 expect(view({consumedMinutes:30,locked:false})).toMatchObject({gateReady:false,access:'잔액 0분 · 기기 잠금 상태 다시 확인'});
 expect(view({consumedMinutes:30,locked:undefined})).toMatchObject({gateReady:false,access:'잔액 0분 · 기기 잠금 상태 확인 중'});
});
test('an unmet local first-study gate suppresses the pass invitation while native priority is still complete',()=>{
 const native={...base,priorityRequired:true,priorityComplete:true};
 expect(timeUseStatus(timeWallet(day,key,native,now),key,native,now,true)).toMatchObject({on:true,gateReady:false,access:'첫 공부 상태 확인 · 제한 앱 잠김'});
});
test('emergency access is labelled separately even without earned minutes',()=>{
 expect(view({usingRewards:false,consumedMinutes:30,emergencyUntil:now+60000,locked:false})).toMatchObject({on:false,totalMinutes:0,gateReady:false,access:'긴급 해제로 제한 앱 열림'});
});

test('11/19 shipped build (gate hidden): an old gate value on the phone never shows gate waiting or a pass',()=>{
 const show=(patch={})=>{const native={...base,...patch};return shipped(timeWallet(day,key,native,now),key,native,now)};
 expect(show()).toMatchObject({on:true,totalMinutes:30,gateActive:false,passLeft:0,gateReady:false,access:'잠금 상태 확인 중 · 제한 앱 잠김'});
 expect(show({passMinutesLeft:10,locked:false})).toMatchObject({gateActive:false,passLeft:0,access:'제한 앱 열림'});
});
