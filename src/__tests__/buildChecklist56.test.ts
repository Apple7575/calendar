// BL-56: 빌드 56 앱 안 확인표 — 16줄(약 5분) + "나중에 할 것"은 따로, PM 글의 수에는 넣지 않는다(빌드 55 BL-40과 같은 틀).
import {BUILD_CHECKS,buildCheckReport,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b56=BUILD_CHECKS.find(b=>b.build===56)!;
const now=b56.items.filter(i=>!i.later),later=b56.items.filter(i=>i.later);
const how=(id:string)=>b56.items.find(i=>i.id===id)?.how??'';

describe('빌드 56 확인표',()=>{
 it('빌드 57 바로 아래에 있다',()=>{
  expect(BUILD_CHECKS.findIndex(b=>b.build===56)).toBe(BUILD_CHECKS.findIndex(b=>b.build===57)+1);expect(latestBuild()).toBeGreaterThan(56);
 });
 it('5분 줄은 15~20개, 번호가 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.length).toBeGreaterThanOrEqual(15);expect(now.length).toBeLessThanOrEqual(20);
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.length).toBeGreaterThanOrEqual(1);
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b56.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('자기 점검이 1번, 관문(시간 사용)은 공부를 다 한 뒤 맨 끝에 모인다(공부를 시작하면 시간 사용이 꺼져서)',()=>{
  expect(now[0].id).toBe('self-check');expect(now[0].how).toContain('빌드 56');
  const gate=now.map((i,n)=>i.id.startsWith('gate-')?n:-1).filter(n=>n>=0);
  expect(gate.length).toBeGreaterThanOrEqual(5);
  expect(gate).toEqual(Array.from({length:gate.length},(_,k)=>now.length-gate.length+k));
  const study=['lock-card','rest-no-gate'].map(id=>now.findIndex(i=>i.id===id));
  for(const n of study)expect(n).toBeGreaterThanOrEqual(0),expect(n).toBeLessThan(gate[0]);
 });
 it('팀장이 고른 항목이 빠지지 않는다',()=>{
  // BL-55 관문
  expect(how('gate-locked')).toContain('관문 지나고');
  expect(how('gate-hold')).toContain('두 손가락');expect(how('gate-hold')).toContain('30초');expect(how('gate-hold')).toContain('이상해요');
  // 다 쓰면 다시 잠김은 평소 쓰다 보면 보여서 나중에, 통행권 5분 안내도 같이(Felix 리뷰)
  expect(now.some(i=>i.id.includes('relock'))).toBe(false);
  expect(how('later-gate-relock')).toContain('다시 잠기');expect(how('later-gate-relock')).toContain('5분');
  expect(b56.notes!.join(' ')).not.toContain('5분으로');
  expect(how('gate-words')).toContain('10장');
  expect(how('gate-off-on')).toContain('껐다');
  expect(how('gate-switch')).toContain('앱 열기 전 관문');
  expect(how('later-gate-emergency')).toContain('긴급 해제');
  // BL-59 휴식, BL-34 잠금 화면 카드
  expect(how('rest-no-gate')).toContain('계속 쓰고 있으면 1분 안에 다시 잠기나요?');
  expect(how('lock-card')).toContain('일시정지');expect(how('lock-card')).toContain('달성');
  expect(how('later-lock-card-rest')).toContain('0:00');
  // 나머지
  for(const [id,word] of [['strange','두 손가락'],['showcase','예시'],['goal-wrap','목표 끝내기'],['verb-pair','割れる'],['speech-bench','비교 시험'],
   ['focus-landscape','알람 끄기'],['done-and-night','오늘 루틴 끝'],['small-evening','다음 행동'],['later-night-timeup','링'],['later-notifications','밤 돌아보기'],
   ['later-emergency-split','긴급 해제'],['later-lime-menu','Diana']] as const)expect(how(id)).toContain(word);
 });
 it('대표님 화면에 커밋 해시·브랜치 이름·카드 번호가 섞이지 않는다',()=>{
  const text=JSON.stringify(b56);
  expect(text).not.toMatch(/\b[0-9a-f]{7}\b|fix\/|feature\/|develop|BL-\d/);
 });
 it('PM 글: 수는 5분 줄만 세고, 나중에 할 것은 아래에 따로',()=>{
  const text=buildCheckReport(b56,{'self-check':{ok:true,note:''}},new Date(2026,10,9));
  expect(text).toContain(`됨 1 · 안 됨 0 · 미확인 ${now.length-1}`);
  expect(text.split('나중에 할 것 (수에 넣지 않음):')[0]).not.toContain('나중에 ·');
 });
 it('빌드 55 확인표는 그대로 남는다',()=>{
  expect(BUILD_CHECKS.findIndex(b=>b.build===55)).toBe(BUILD_CHECKS.findIndex(b=>b.build===56)+1);
 });
});
