import {emptyData,checkMorning,type RoutineData} from '../lib/routineModel';
import {monthAlbumCard,monthAlbumText} from '../lib/monthAlbum';
import {stickerFor} from '../lib/calendarSticker';
import {stickerPresentation} from '../lib/stickerPresentation';

// S2-07(PM 승인 2026-11-07): 한 달 앨범 카드에는 달·동물·숫자 3개(와 스티커 칸의 날짜)만 들어간다.
// 일기·사진·목표·할 일·공부 메모 같은 개인 기록은 카드 데이터에 섞이지 않는다.
const small=(data:RoutineData,key:string)=>checkMorning(checkMorning(data,key,'min',0),key,'min',1);
const TODAY='2026-11-20';

function november(){
 let data=emptyData();
 for(const key of ['2026-11-02','2026-11-03','2026-11-04','2026-11-10','2026-11-11'])data=small(data,key);
 // 10월 마지막 날은 11월 카드에 들어가지 않는다.
 data=small(data,'2026-10-31');
 return data;
}

describe('한 달 앨범 카드 내용',()=>{
 test('실천 일수 · 가장 긴 연속 · 작게만 일수',()=>{
  const card=monthAlbumCard(november(),'2026-11',TODAY)!;
  expect(card.title).toBe('2026년 11월');
  expect(card.stats).toEqual([{label:'실천',value:5},{label:'가장 긴 연속',value:3},{label:'작게만',value:5}]);
 });
 test('스티커는 기록 달력과 같은 동물·포즈, 그 달의 실천한 날에만',()=>{
  const card=monthAlbumCard(november(),'2026-11',TODAY)!;
  expect(card.stickers.map(s=>s.dayKey)).toEqual(['2026-11-02','2026-11-03','2026-11-04','2026-11-10','2026-11-11']);
  for(const s of card.stickers)expect({animal:s.animal,pose:s.pose}).toEqual(stickerFor(s.dayKey));
 });
 test('그 달의 동물은 마지막으로 실천한 날의 친구',()=>{
  const card=monthAlbumCard(november(),'2026-11',TODAY)!;
  expect(card.animal).toBe(stickerFor('2026-11-11').animal);
 });
 test('달력 칸은 월요일부터, 다른 달 날짜는 빈 칸',()=>{
  const card=monthAlbumCard(november(),'2026-11',TODAY)!;
  expect(card.weeks[0]).toEqual([null,null,null,null,null,null,'2026-11-01']);
  expect(card.weeks.flat().filter(Boolean)).toHaveLength(30);
 });
 test('오늘 뒤의 날은 스티커가 없다',()=>{
  const card=monthAlbumCard(november(),'2026-11','2026-11-03')!;
  expect(card.stickers.map(s=>s.dayKey)).toEqual(['2026-11-02','2026-11-03']);
 });
 test('실천 0일인 달은 카드가 없다',()=>{
  expect(monthAlbumCard(november(),'2026-09',TODAY)).toBeNull();
 });
});

describe('카드에 개인 기록이 섞이지 않는다',()=>{
 // Felix 리뷰(S2-07): RoutineData에 실제로 있는 개인 칸을 모두 채워 본다. 오늘(11-20) 뒤 날짜에 두어 숫자는 바꾸지 않는다.
 const SECRET=['비밀 공부 메모','다음엔 3장','회로 이론','첫 행동 비밀','다음 행동 비밀','집중 계획 비밀','필기 글 비밀','주간 메모 비밀','말하기 답 비밀','말하기 주제 비밀','큰 목표 비밀','목표 이유 비밀','아침 산책 목표'];
 function withPrivate(){
  const data=november();
  return {...data,
   bookSessions:[{id:'b1',subject:'회로 이론',startedAt:'2026-11-05T09:00:00',completedAt:'2026-11-05T09:25:00',seconds:1500,note:'비밀 공부 메모',next:'다음엔 3장'}],
   priorityDays:{'2026-11-25':{day:'2026-11-25',createdAt:'2026-11-25T08:00:00Z',updatedAt:'2026-11-25T08:00:00Z',tasks:[{id:'p1',subject:'회로 이론',action:'첫 행동 비밀',preparation:'',target:'',minimum:120,nextAction:'다음 행동 비밀'}]}},
   focusPlans:[{id:'f1',cycleId:'c1',subject:'회로 이론',text:'집중 계획 비밀',at:'2026-11-25T09:00:00Z',day:'2026-11-25',minutes:5}],
   handwritingReceipts:[{id:'h1',imageHash:'x',subject:'회로 이론',at:'2026-11-25T09:30:00Z',day:'2026-11-25',lines:['필기 글 비밀'],languages:['ko'],units:6,duplicateUnits:0,minutes:0,policyVersion:1}],
   weeklyNotes:{'2026-11-16':{text:'주간 메모 비밀',at:'2026-11-22T10:00:00Z'}},
   speakingRecords:[{id:'s1',at:'2026-11-25T10:00:00Z',day:'2026-11-25',topicId:'t',topicTitle:'말하기 주제 비밀',question:'q',answer:'말하기 답 비밀',seconds:30,status:'answered'}],
   primaryGoal:{id:'g',title:'큰 목표 비밀',why:'목표 이유 비밀',weeklyTargetDays:3,createdAt:'2026-11-01T00:00:00Z',updatedAt:'2026-11-01T00:00:00Z'},
   goals:[{title:'아침 산책 목표'}],
  } as unknown as RoutineData;
 }
 test('카드 데이터 어디에도 메모·과목·일기·사진 경로·목표 이름이 없다',()=>{
  const json=JSON.stringify(monthAlbumCard(withPrivate(),'2026-11',TODAY));
  for(const s of SECRET)expect(json).not.toContain(s);
  expect(json).not.toMatch(/file:|https?:|\.jpe?g|\.png/);
 });
 test('카드 데이터의 칸은 정해진 것뿐',()=>{
  const card=monthAlbumCard(withPrivate(),'2026-11',TODAY)!;
  expect(Object.keys(card).sort()).toEqual(['animal','animalName','month','stats','stickers','title','weeks']);
  for(const s of card.stickers)expect(Object.keys(s).sort()).toEqual(['animal','dayKey','pose']);
 });
 test('카드에 보이는 글자는 달·동물·숫자 3개와 날짜 숫자뿐',()=>{
  const card=monthAlbumCard(withPrivate(),'2026-11',TODAY)!;
  const days=card.weeks.flat().filter(Boolean).map(k=>String(Number(k!.slice(-2))));
  expect(monthAlbumText(card)).toEqual(['2026년 11월',stickerPresentation(card.animal).name,...days,'실천','6일','가장 긴 연속','4일','작게만','5일']);
 });
});
