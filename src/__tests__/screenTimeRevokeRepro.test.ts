// 재현(대표님 build54, 2026-11-08): 스크린타임 권한을 끄고 제한 앱을 쓴 뒤 다시 켜면, 끈 동안 쓴 분이 consumed로 들어와 모은 시간이 0이 된다.
// 대표님 규칙: "권한 끈 동안 쓴 시간은 빼지 않기". 이 파일은 JS·저장 쪽에서 그 숫자가 어디까지 퍼지는지 고정한다(앱 코드는 바꾸지 않는다).
// 폰(Swift)이 consumed를 올리는 부분은 Ian 담당. 여기서는 폰이 올려 보낸 숫자를 그대로 받는다고 놓는다.
import {emptyData,withDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {PROPOSED_MONEY_RATES,startMoneyRewards,moneySummary} from '../lib/moneyRewards';
import {reconcileCommitments,weeklyInterest} from '../lib/commitments';
import {timeWallet} from '../lib/timeWallet';
import {mergePlayLog,readPlayLog} from '../lib/playLog';
import type {ScreenTimeStatus} from '../lib/screenTime';

jest.mock('../lib/supabase',()=>({supabase:{}}));
const t=(d:number,h:number,m=0)=>new Date(2026,10,d,h,m).getTime();
const MON='2026-11-09',TUE='2026-11-10';
const wallet=()=>startMoneyRewards(emptyData(),MON,'w',PROPOSED_MONEY_RATES,new Date(t(9,5)));
const earnOn=(d:RoutineData,k:string,minutes:number)=>withDay(d,k,day=>({...day,bonus:{...day.bonus,book:minutes}}));
const used=(d:RoutineData,c:Record<string,number>):RoutineData=>({...d,playLog:{rows:[],coverage:[],consumed:{...(d.playLog?.consumed??{}),...c}}});
const status=(over:Partial<ScreenTimeStatus>):ScreenTimeStatus=>({supported:true,authorized:true,enabled:true,rewardMode:true,day:MON,selectedApps:3,selectedCategories:0,selectedWebsites:0,grantedMinutes:55,consumedMinutes:5,morningComplete:true,locked:false,lastEvent:'',lastEventAt:0,...over});

/** ScreenTimeState.swift:95 하루 넘김 빚을 그대로 옮긴 것(표 계산용). */
const rolloverDebt=(r:{paid:number;consumed:number;penalty?:number;debtIn?:number})=>Math.min(60,Math.max(0,(r.penalty??0)+(r.debtIn??0)+r.consumed-r.paid));

describe('권한을 끈 동안 쓴 분이 consumed로 들어오면 (지금 동작)',()=>{
 test('시간 보관함: 모은 55분, 진짜 사용 5분, 끈 동안 50분 → 쓸 수 있는 시간 0분 (규칙대로면 50분)',()=>{
  const day=withDay(emptyData(),MON,d=>({...d,paid:{...d.paid,morning:10,words:45},morning:[true,true,true]})).days[MON];
  expect(timeWallet(day,MON,status({consumedMinutes:55}),t(9,12))).toMatchObject({balance:0,available:0});
  expect(timeWallet(day,MON,status({consumedMinutes:5}),t(9,12))).toMatchObject({balance:50,available:50});
 });
 test('하루 기록(playLog.consumed, 백업에 들어감): 폰이 보낸 숫자를 그대로 저장하고, 폰이 고친 숫자를 보내면 덮어쓴다',()=>{
  let d=mergePlayLog(emptyData(),status({supportsPlayLog:true,consumedByDay:{[MON]:55}}));
  expect(readPlayLog(d).consumed).toEqual({[MON]:55});
  d=mergePlayLog(d,status({supportsPlayLog:true,consumedByDay:{[MON]:5}}));
  expect(readPlayLog(d).consumed).toEqual({[MON]:5}); // JS는 따라온다: 폰만 고치면 저장 숫자도 고쳐진다
 });
 test('안 쓴 시간 이자(돈): 부풀려진 사용으로 그날 이자가 0원이 되고, 한 번 정산된 날은 숫자를 고쳐도 다시 정산하지 않는다',()=>{
  const right=reconcileCommitments(used(earnOn(wallet(),MON,55),{[MON]:5}),t(10,5));
  expect(weeklyInterest(right,MON).days[0]).toMatchObject({unusedMinutes:50,won:1500});
  const wrong=reconcileCommitments(used(earnOn(wallet(),MON,55),{[MON]:55}),t(10,5));
  expect(weeklyInterest(wrong,MON).days[0]).toMatchObject({unusedMinutes:0,won:0});
  const fixedLater=reconcileCommitments(used(wrong,{[MON]:5}),t(10,6));
  expect(weeklyInterest(fixedLater,MON).days[0]).toMatchObject({won:0}); // 잃은 1,500원은 돌아오지 않는다
  expect(moneySummary(fixedLater).balance).toBe(0);
 });
 test('다음 날로 넘어가는 빚: 끈 동안 80분을 쓰면 다음 날 30분 빚 → 다음 날 이자도 줄어든다',()=>{
  const base=earnOn(earnOn(wallet(),MON,55),TUE,40);
  const right=reconcileCommitments({...used(base,{[MON]:5,[TUE]:0}),interestSince:MON},t(11,5));
  const wrong=reconcileCommitments({...used(base,{[MON]:85,[TUE]:0}),interestSince:MON},t(11,5));
  expect(weeklyInterest(right,MON).days.map(x=>[x.dayKey,x.unusedMinutes,x.won])).toEqual([[MON,50,1500],[TUE,40,1200]]);
  expect(weeklyInterest(wrong,MON).days.map(x=>[x.dayKey,x.unusedMinutes,x.won])).toEqual([[MON,0,0],[TUE,10,300]]);
 });
});

describe('하루 넘김 빚 영향 표 (ScreenTimeState.swift:95, 상한 60분)',()=>{
 // 모은 55분, 진짜 사용 5분. "끈 동안"은 권한이 꺼진 사이 제한 앱을 쓴 분.
 // 폰의 한 묶음 감시는 120분까지라서, 끈 동안 쓴 분이 많아도 consumed는 기존 값 + 120을 넘지 않는다고 추정한다(Ian 확인 필요).
 const rows=[0,30,50,80,200].map(off=>{
  const consumed=5+Math.min(off,120),fixed=5;
  return {off,consumed,balance:Math.max(0,55-consumed),debtNow:rolloverDebt({paid:55,consumed}),debtFixed:rolloverDebt({paid:55,consumed:fixed})};
 });
 test('지금 vs 고친 뒤',()=>{
  expect(rows).toEqual([
   {off:0,consumed:5,balance:50,debtNow:0,debtFixed:0},
   {off:30,consumed:35,balance:20,debtNow:0,debtFixed:0},
   {off:50,consumed:55,balance:0,debtNow:0,debtFixed:0},
   {off:80,consumed:85,balance:0,debtNow:30,debtFixed:0},
   {off:200,consumed:125,balance:0,debtNow:60,debtFixed:0},
  ]);
 });
 test('Ian 고침(fix/screen-time-auth-gap 2ff368b) 뒤: consumed ≤ 앱이 연 시간(올림+1분). 5분 연 날이면 6분까지만, 빚 0',()=>{
  const open=Math.ceil(5)+1,capped=(c:number)=>c>open?open:c;
  expect([0,30,50,80,200].map(off=>{const c=capped(5+Math.min(off,120));return [off,c,Math.max(0,55-c),rolloverDebt({paid:55,consumed:c})]})).toEqual([
   [0,5,50,0],[30,6,49,0],[50,6,49,0],[80,6,49,0],[200,6,49,0],
  ]);
 });
 test('빌드 55 첫 실행의 어제 빚 한 번 고침: 상한 60분이 걸렸던 날은 폰(빚 − 초과분)과 JS(연 시간으로 다시 계산)가 달라진다',()=>{
  // 어제(MON) 모은 0분, 이벤트 100분, 앱이 연 시간 30분 → 폰 빚 min(60,100)=60. 고침: 60 − (100 − 30) = 0. 다시 계산하면 min(60,30) = 30.
  const phoneDebt=Math.max(0,rolloverDebt({paid:0,consumed:100})-(100-30));
  expect([phoneDebt,rolloverDebt({paid:0,consumed:30})]).toEqual([0,30]);
  // JS는 고친 consumedByDay[어제]=30을 받아 30분이 넘어왔다고 보고, 오늘 이자를 그만큼 덜 준다(폰은 빚 0).
  const d=reconcileCommitments({...used(earnOn(wallet(),TUE,40),{[MON]:30,[TUE]:0}),interestSince:TUE},t(11,5));
  expect(weeklyInterest(d,MON).days.map(x=>[x.dayKey,x.unusedMinutes,x.won])).toEqual([[TUE,10,300]]); // 폰 기준이면 40분·1,200원
 });
 test('벌점 10분·어제 빚 20분이 있는 날도 끈 동안 쓴 분만큼 빚이 커진다',()=>{
  expect(rolloverDebt({paid:55,consumed:5,penalty:10,debtIn:20})).toBe(0);
  expect(rolloverDebt({paid:55,consumed:55,penalty:10,debtIn:20})).toBe(30);
  expect(rolloverDebt({paid:55,consumed:85,penalty:10,debtIn:20})).toBe(60);
 });
});
