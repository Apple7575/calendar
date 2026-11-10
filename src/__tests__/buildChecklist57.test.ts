// BL-78: 빌드 57 앱 안 확인표 — 지금 볼 줄과 "나중에"를 나눈다(빌드 56 BL-56과 같은 틀). 실제로 merge된 카드의 줄만.
import {BUILD_CHECKS,buildCheckReport,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b57=BUILD_CHECKS.find(b=>b.build===57)!;
const now=b57.items.filter(i=>!i.later),later=b57.items.filter(i=>i.later);
const how=(id:string)=>b57.items.find(i=>i.id===id)?.how??'';

describe('빌드 57 확인표',()=>{
 it('빌드 57 항목이 있고 최신 빌드 이상이다',()=>{
  expect(BUILD_CHECKS.some(b=>b.build===57)).toBe(true);expect(latestBuild()).toBeGreaterThanOrEqual(57);
 });
 it('지금 볼 줄은 15~20개, 번호가 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.length).toBeGreaterThanOrEqual(15);expect(now.length).toBeLessThanOrEqual(20);
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.length).toBeGreaterThanOrEqual(1);
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b57.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('자기 점검 다음에 처음 만든 위젯 2개를 먼저, 돈·잠금과 사진은 지금 볼 줄에 있다(Felix)',()=>{
  expect(now[0].id).toBe('self-check');expect(now[0].how).toContain('빌드 57');
  expect(now[1].id).toBe('goal-widget');expect(now[2].id).toBe('routine-card');
  for(const id of ['rest-relock','alarm-open','reward-pages','reward-choose','desk-photo','desk-retake'])expect(now.some(i=>i.id===id)).toBe(true);
 });
 it('Ian 리뷰: 복약 단계 안내, 집중 카드 과목 숨김, 8번을 본 뒤 9번',()=>{
  expect(how('routine-card')).toContain('복약 확인 단계');
  expect(how('routine-one-card')).toContain('집중 공부');expect(how('routine-one-card')).toContain('스위치는 원하는 대로');
  expect(how('hide-subject')).not.toContain('원하는 대로');
  expect(how('rest-relock')).toContain('앱 열기 전 관문');
  expect(how('alarm-open')).toContain('8번을 먼저 본 뒤');expect(how('alarm-open')).toContain('휴식 종');
  expect(how('goal-widget')).toContain('날짜를 정한 목표');
 });
 it('공부 한 번으로 잇는 줄은 안내한 6~11번에 있다',()=>{
  expect(b57.notes![0]).toContain('6~11번');
  expect(now.slice(5,11).map(i=>i.id)).toEqual(['parking-write','parking-rest','rest-relock','alarm-open','reward-pages','reward-choose']);
 });
 it('줄 모음의 핵심 말이 빠지지 않는다',()=>{
  for(const [id,word] of [['goal-widget','이유 줄'],['routine-card','다음 단계'],['hide-subject','루틴 단계'],['routine-one-card','한 장'],['parking-write','타이머'],['parking-rest','저절로'],
   ['rest-relock','20초'],['alarm-open','앱 열기'],['reward-pages','0일'],['reward-choose','계속 공부할까요'],['desk-photo','사진첩'],['goal-voice','마이크'],['street-word','내일 먼저'],['later-street-word','새 카드'],
   ['later-widget-photos','Diana'],['later-routine-card-photos','+1:05:00'],['later-desk-morning','다음 날'],['later-voice-emergency','그만 듣기'],['later-missed-30','30분'],['later-halfway-answer','그대로 가기'],['later-radio','Siri']] as const)expect(how(id)).toContain(word);
 });
 it('merge되지 않은 일은 넣지 않는다',()=>{
  const text=JSON.stringify(b57);
  for(const word of ['GPT','청소','앨범','shield','방패'])expect(text).not.toContain(word);
 });
 it('대표님 화면에 커밋 해시·브랜치 이름·카드 번호가 섞이지 않는다',()=>{
  expect(JSON.stringify(b57)).not.toMatch(/\b[0-9a-f]{7}\b|fix\/|feature\/|develop|BL-\d/);
 });
 it('PM 글: 수는 지금 볼 줄만 세고, 나중에 할 것은 아래에 따로',()=>{
  const text=buildCheckReport(b57,{'self-check':{ok:true,note:''}},new Date(2026,10,9));
  expect(text).toContain(`됨 1 · 안 됨 0 · 미확인 ${now.length-1}`);
  expect(text.split('나중에 할 것 (수에 넣지 않음):')[0]).not.toContain('나중에 ·');
 });
 it('빌드 56 확인표는 그대로 남는다',()=>{
  expect(BUILD_CHECKS.some(b=>b.build===56)).toBe(true);
 });
});
