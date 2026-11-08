// BL-70: 예약 지킴률(최근 4주). 보상과 같은 창으로 "지킨 예약"을 세고, 시간대별로 가장 잘 지킨 곳을 찾는다.
import {emptyData,routineDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import type {StudyReservation} from '../lib/studyReservation';
import {keepSlotOf,lastFourWeeks,MIN_SLOT,recommendedChoice,reservationKeepRate} from '../lib/reservationKeepRate';

jest.mock('../lib/supabase',()=>({supabase:{}}));

const MIN=60000;
const t=(d:number,h:number,m=0)=>new Date(2026,10,d,h,m).getTime();
/** a finished study at `asked`, then a reservation answered right away for `at` (choice by distance). */
function row(id:string,asked:number,at?:number):StudyReservation{
 if(at===undefined)return {id,subject:'전기기사',askedAt:asked,choice:'none',answeredAt:asked};
 const gap=at-asked,choice=gap===10*MIN?'10m':gap===30*MIN?'30m':'evening';
 return {id,subject:'전기기사',askedAt:asked,choice,answeredAt:asked,at};
}
const data=(rows:StudyReservation[],starts:number[]):RoutineData=>({...emptyData(),studyReservations:rows,bookSessions:starts.map((s,i)=>({id:'s'+i,startedAt:new Date(s).toISOString()})) as never} as RoutineData);

describe('reservationKeepRate',()=>{
 it('세는 법: 물은 수 · 고른 수 · 보상과 같은 창(10분 전~30분 뒤)으로 지킨 수',()=>{
  const rows=[row('a',t(3,9),t(3,9,10)),row('b',t(3,13),t(3,13,30)),row('c',t(4,10),t(4,20)),row('d',t(4,15)),{id:'e',subject:'x',askedAt:t(4,16)}];
  const starts=[t(3,9,5),/* a: 5 min early → kept */ t(3,14,10),/* b: 40 min late → not kept */ t(4,20,25) /* c: 25 min late → kept */];
  const k=reservationKeepRate(data(rows,starts),'2026-11-03','2026-11-04',t(5,9));
  expect(k).toMatchObject({asked:5,reserved:3,keptOnTime:2,pending:0});
  expect(k.reservedRate).toBeCloseTo(3/5);expect(k.keptRate).toBeCloseTo(2/3);
 });
 it('기간은 묻는 날(04시 기준) from~to를 포함, 새벽 2시는 전날로',()=>{
  const rows=[row('a',t(2,23),t(2,23,10)),row('b',t(3,2),t(3,2,10)),row('c',t(5,9),t(5,9,10))];
  const k=reservationKeepRate(data(rows,[]),'2026-11-02','2026-11-04',t(6,9));
  expect(routineDay(new Date(t(3,2)))).toBe('2026-11-02');
  expect(k.asked).toBe(2);
 });
 it('창이 아직 안 닫힌 예약은 pending으로 빼고 keptRate에 넣지 않는다',()=>{
  const k=reservationKeepRate(data([row('a',t(5,9),t(5,9,30))],[]),'2026-11-05','2026-11-05',t(5,9,40));
  expect(k).toMatchObject({reserved:1,pending:1,keptOnTime:0,keptRate:null});
  const later=reservationKeepRate(data([row('a',t(5,9),t(5,9,30))],[]),'2026-11-05','2026-11-05',t(5,10,1));
  expect(later).toMatchObject({pending:0,keptRate:0});
 });
 it('아직 오지 않은 시작은 지킨 것으로 세지 않는다',()=>{
  const k=reservationKeepRate(data([row('a',t(5,9),t(5,9,10))],[t(5,9,12)]),'2026-11-05','2026-11-05',t(5,9,11));
  expect(k).toMatchObject({keptOnTime:0,pending:1});
 });
 it('잘 지키는 시간대: 2번 이상, 0%가 아닌 곳 중 가장 높은 곳',()=>{
  const rows=[row('m1',t(3,8),t(3,8,10)),row('m2',t(4,8),t(4,8,10)),row('e1',t(3,10),t(3,20)),row('e2',t(4,10),t(4,20)),row('e3',t(5,10),t(5,20)),row('d1',t(6,13),t(6,13,10))];
  const starts=[t(3,8,10),/* m1 kept */ t(3,20,5),t(4,20),t(5,20,1),/* e1..e3 kept */ t(6,13,10) /* d1 kept, but only 1 */];
  const k=reservationKeepRate(data(rows,starts),'2026-11-01','2026-11-07',t(8,9));
  expect(k.slots.find(s=>s.id==='morning')).toMatchObject({reserved:2,kept:1});
  expect(k.best).toMatchObject({id:'evening',reserved:3,kept:3});
  expect(MIN_SLOT).toBe(2);
 });
 it('기록이 적거나 모두 못 지켰으면 best도 추천도 없다',()=>{
  const few=reservationKeepRate(data([row('a',t(3,10),t(3,20))],[t(3,20)]),'2026-11-01','2026-11-07',t(8,9));
  expect(few.best).toBeNull();
  const none=reservationKeepRate(data([row('a',t(3,10),t(3,20)),row('b',t(4,10),t(4,20))],[]),'2026-11-01','2026-11-07',t(8,9));
  expect(none.best).toBeNull();
  expect(recommendedChoice([{choice:'evening',label:'저녁 8시',at:t(9,20)}],none)).toBeNull();
 });
 it('A안 추천: 오늘 보기 중 잘 지키는 시간대에 드는 첫 보기, 오늘은 끝은 고르지 않는다',()=>{
  const rows=[row('e1',t(3,10),t(3,20)),row('e2',t(4,10),t(4,20))];
  const k=reservationKeepRate(data(rows,[t(3,20),t(4,20,10)]),'2026-11-01','2026-11-07',t(8,9));
  const opts=[{choice:'10m' as const,label:'10분 뒤',at:t(9,15,10)},{choice:'30m' as const,label:'30분 뒤',at:t(9,15,30)},{choice:'evening' as const,label:'저녁 8시',at:t(9,20)},{choice:'none' as const,label:'오늘은 끝'}];
  expect(recommendedChoice(opts,k)).toBe('evening');
  expect(recommendedChoice(opts.slice(0,2),k)).toBeNull();
 });
 it('시간대 경계: 4·12·18·21시',()=>{
  expect([3,4,11,12,17,18,20,21].map(h=>keepSlotOf(t(9,h)))).toEqual(['night','morning','morning','day','day','evening','evening','night']);
 });
 it('최근 4주 = 오늘 포함 28일',()=>{
  const k=lastFourWeeks(data([row('old',t(1,10),t(1,20)),row('new',t(28,10),t(28,20))],[]),t(28,22));
  expect(k.from).toBe('2026-11-01');expect(k.to).toBe('2026-11-28');expect(k.asked).toBe(2);
  expect(lastFourWeeks(data([row('old',t(1,10),t(1,20))],[]),t(29,22)).asked).toBe(0);
 });
 it('지금 답을 기다리는 질문(10분 안)은 세지 않고, 지난 뒤 답 없이 남은 질문은 센다',()=>{
  const waiting={id:'w',subject:'x',askedAt:t(9,15)};
  expect(reservationKeepRate(data([waiting],[]),'2026-11-09','2026-11-09',t(9,15,5)).asked).toBe(0);
  expect(reservationKeepRate(data([waiting],[]),'2026-11-09','2026-11-09',t(9,15,11)).asked).toBe(1);
 });
 it('기록이 없으면 비율은 null',()=>{
  expect(reservationKeepRate(emptyData(),'2026-11-01','2026-11-07')).toMatchObject({asked:0,reservedRate:null,keptRate:null,best:null});
 });
});

describe('예시 기록 모드(BL-39)에도 예약 줄이 있다 (Felix·Mason)',()=>{
 it('최근 4주 안에서 저녁이 잘 지키는 시간대, 못 지킨 것과 "오늘은 끝"도 섞여 있다',()=>{
  const {showcaseData}=require('../lib/showcase');
  const NOW=new Date(2026,10,9,15,0);
  const d=showcaseData(NOW),k=lastFourWeeks(d,NOW.getTime());
  expect(k.asked).toBeGreaterThanOrEqual(6);
  expect(k.reserved).toBeGreaterThan(k.keptOnTime);
  expect(k.keptOnTime).toBeGreaterThanOrEqual(2);
  expect(k.best?.id).toBe('evening');
  expect(studyRows(d).some(r=>r.choice==='none')).toBe(true);
  // 보상 정산이 예시 데이터를 바꾸지 않는다(지킨 줄은 rewardedAt이 미리 있다)
  const {settleReservationReward}=require('../lib/studyReservation');
  expect(settleReservationReward(d,NOW.getTime())).toBe(d);
 });
});
const studyRows=(d:RoutineData)=>(d as {studyReservations?:StudyReservation[]}).studyReservations??[];
