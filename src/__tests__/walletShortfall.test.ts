// 대표님 제보 #CUZRL(11/19, build 69): "받은 시간보다 사용 시간이 더 많을 수 있나? 단어로 5분 받았는데 사용 시간이 많다고 그냥 사라졌어."
// 폰 계산(ScreenTimeStorage.netGranted): 반영 = max(0, 보낸 보상 합 − 오늘 벌점 − 넘어온 빚 − 앱 안 영상). 쓴 시간(consumed)은 따로 쌓인다.
// 시간을 쓴 뒤 벌점이 들어오면 반영이 쓴 시간보다 작아지고, 잔액 max(0, 반영 − 사용)은 0분에 멈춘다. 새 보상은 그 차이를 먼저 채운다.
import {emptyData,getDay,withDay} from '../lib/routineModel';
import {timeWallet,walletShortfall} from '../lib/timeWallet';
const key='2026-11-19';
/** ScreenTimeStorage.netGranted 그대로. */
const netGranted=(paid:number,penalty:number,debt=0,video=0)=>Math.max(0,paid-penalty-debt-video);
/** 04:00 넘어가는 빚 계산(11/15 규칙) 그대로: 쓴 시간은 그날 남은 만큼까지만 센다. */
const carry=(paid:number,penalty:number,used:number,debt=0,video=0)=>{const usedForDebt=Math.min(used,Math.max(0,paid-penalty-debt-video));return Math.min(60,Math.max(0,penalty+debt+usedForDebt+video-paid));};
const native=(granted:number,consumed:number,penalty:number,debt=0)=>({supported:true,authorized:true,enabled:true,rewardMode:true,day:key,morningComplete:true,usingRewards:true,grantedMinutes:granted,consumedMinutes:consumed,penaltyMinutes:penalty,debtMinutes:debt} as never);
const dayWith=(words:number)=>getDay(withDay(emptyData(),key,d=>({...d,paid:{morning:10,words,gym:0}})),key);

test('reproduces #CUZRL: use first, then a penalty, then +5 from words leaves the balance at 0',()=>{
 // 아침 10 + 단어 30 = 40분 받고 30분 썼다. 그 뒤 집중 그만두기 벌점 20분 → 반영 20분, 사용 30분.
 const before=timeWallet(dayWith(30),key,native(netGranted(40,20),30,20));
 expect(before).toMatchObject({credited:20,used:30,balance:0,reason:'사용 시간을 모두 썼어요'});
 // 단어 +5분 → 반영 25분, 그래도 사용 30분보다 작아서 잔액 0분: 5분이 '사라진' 것처럼 보인다.
 const after=timeWallet(dayWith(35),key,native(netGranted(45,20),30,20));
 expect(after).toMatchObject({credited:25,used:30,balance:0,available:0});
 expect(walletShortfall(before,native(20,30,20)).minutes).toBe(10);
 expect(walletShortfall(after,native(25,30,20)).minutes).toBe(5);
 // 같은 날 안에서는 새 보상이 부족분을 먼저 채우지만, 04:00에는 쓴 시간이 빚으로 넘어가지 않아 이 부족분이 사라진다(정책 질문).
 expect(carry(45,20,30)).toBe(0);
});

test('the screen explains the gap in plain words instead of "반영 25 − 사용 30 = 잔액 0"',()=>{
 const w=timeWallet(dayWith(35),key,native(25,30,20));
 const s=walletShortfall(w,native(25,30,20));
 expect(s.formula).toBe('오늘 반영 25분 − 실제 사용 30분 = 부족 5분 (잔액 0분)');
 expect(s.lines).toEqual([
  '쓴 시간 30분이 오늘 반영된 25분보다 5분 많아요.',
  '시간을 쓴 뒤에 벌점·넘어온 부족분·앱 안 영상 20분이 빠져서 생긴 차이예요.',
  '새로 모은 시간은 이 5분을 먼저 채운 뒤에 잔액으로 쌓여요.',
 ]);
 expect(s.hero).toBe('새로 모은 시간이 부족분 5분을 먼저 채우고 있어요');
});

test('penalties bigger than everything earned: reflected 0, new minutes fill the penalty first',()=>{
 const w=timeWallet(dayWith(0),key,native(netGranted(10,20),0,20));
 const s=walletShortfall(w,native(0,0,20));
 expect(w.credited).toBe(0);
 expect(s.minutes).toBe(10);
 expect(s.lines).toEqual(['벌점·넘어온 부족분·앱 안 영상 20분이 모은 10분보다 많아서 오늘 반영된 시간이 0분이에요.','새로 모은 시간은 이 10분을 먼저 채운 뒤에 잔액으로 쌓여요.']);
});

test('normal day: no shortfall, the old formula stays',()=>{
 const w=timeWallet(dayWith(30),key,native(40,10,0));
 const s=walletShortfall(w,native(40,10,0));
 expect(s).toEqual({minutes:0,lines:[],hero:null,formula:'오늘 반영 40분 − 실제 사용 10분 = 잔액 30분'});
});
