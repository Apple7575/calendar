// 11/19 시간 보관함 B안: 오늘 있었던 +/−를 시각 순서로. 규칙(새 보상이 부족분을 먼저 채움)은 그대로이고 표시만 한다.
import {emptyData,emptyDay} from '../lib/routineModel';
import {walletTimeline,signedMinutes} from '../lib/walletTimeline';
const key='2026-11-19';
const at=(h:number,m:number)=>new Date(2026,10,19,h,m).toISOString();
const native=(p:Record<string,unknown>={})=>({supported:true,authorized:true,enabled:true,rewardMode:true,day:key,morningComplete:true,usingRewards:false,grantedMinutes:0,consumedMinutes:0,...p} as never);
const dataWith=(paid:{morning:number;words:number;gym:number},extra:Record<string,unknown>={})=>{const d=emptyData();d.days[key]={...emptyDay(),paid};return Object.assign(d,extra);};

test('#CUZRL shape: −5 big number, cause named, and 받음·빠짐·씀 adds up to it',()=>{
 // 아침 10 + 단어 35 = 45, 공부 중단 벌점 10분 두 번(20분), 30분 사용 → 폰 반영 25, 잔액 0, 부족 5.
 const data=dataWith({morning:10,words:35,gym:0},{focusPenalties:[{id:'q1',timerId:'t',at:at(13,5),day:key,minutes:10,won:1000},{id:'q2',timerId:'t',at:at(9,20),day:key,minutes:10,won:1000}]});
 const t=walletTimeline(data,key,native({grantedMinutes:25,consumedMinutes:30,penaltyMinutes:20}));
 expect(t.remaining).toBe(-5);
 expect(t.why).toBe('공부 중단·쓴 시간 때문에 5분 모자라요. 다음에 모은 시간이 먼저 채워요.');
 expect({received:t.received,deducted:t.deducted,used:t.used,net:t.net}).toEqual({received:45,deducted:20,used:30,net:-5});
 expect(t.note).toBeNull();
 // 시각이 있는 벌점은 시각 순서, 시각 없는 적립은 '오늘', 사용은 합계 한 줄로 맨 끝.
 expect(t.events.map(e=>[e.at??'오늘',e.name,e.minutes])).toEqual([['09:20','공부 중단',-10],['13:05','공부 중단',-10],['오늘','아침 루틴',10],['오늘','오늘 단어 목표',35],['오늘','제한 앱 사용 (오늘 합계)',-30]]);
 expect(t.hasUntimed).toBe(true);
});
test('carried shortfall sits at 04:00, video is one aggregated row, and never-invented times',()=>{
 const data=dataWith({morning:10,words:20,gym:0});
 const t=walletTimeline(data,key,native({grantedMinutes:4,consumedMinutes:0,penaltyMinutes:0,debtMinutes:8,videoUseMinutes:18}));
 expect(t.events[0]).toMatchObject({at:'04:00',name:'어제에서 넘어온 부족분',minutes:-8});
 expect(t.events.at(-1)).toMatchObject({name:'앱 안 영상 (오늘 합계)',minutes:-18});
 expect(t.events.at(-1)?.at).toBeUndefined();
 expect(t.remaining).toBe(4);expect(t.why).toBeNull();expect(t.net).toBe(4);
});
test('device total above recorded penalties shows the rest as one untimed row',()=>{
 const t=walletTimeline(dataWith({morning:10,words:0,gym:0}),key,native({grantedMinutes:0,penaltyMinutes:30}));
 expect(t.events.find(e=>e.key==='pen:unexplained')).toMatchObject({minutes:-30});
 expect(t.remaining).toBe(-20);expect(t.why).toContain('벌점 때문에 20분 모자라요');expect(t.net).toBe(-20);
});
test('minutes not yet on the phone are named instead of a silent mismatch',()=>{
 const t=walletTimeline(dataWith({morning:10,words:20,gym:0}),key,native({grantedMinutes:10}));
 expect(t.remaining).toBe(10);expect(t.net).toBe(30);expect(t.note).toBe('이 중 20분은 아직 기기에 반영되지 않았어요.');
});
test('not connected: no device numbers, a plain connect note',()=>{
 const t=walletTimeline(dataWith({morning:10,words:0,gym:0}),key,null);
 expect(t.remaining).toBe(0);expect(t.used).toBe(0);expect(t.note).toBe('제한 앱을 연결하면 모은 시간이 기기 잔액에 반영돼요.');
});
test('signed minutes use a real minus sign',()=>{expect(signedMinutes(-5)).toBe('−5분');expect(signedMinutes(5)).toBe('+5분');expect(signedMinutes(0)).toBe('0분');});
