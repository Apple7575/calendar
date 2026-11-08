// BL-40: 빌드 55 앱 안 확인표 — 24줄(약 6~7분) + "나중에 할 것"은 따로, PM 글의 수에는 넣지 않는다.
import {BUILD_CHECKS,buildCheckReport,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b55=BUILD_CHECKS.find(b=>b.build===55)!;
const now=b55.items.filter(i=>!i.later),later=b55.items.filter(i=>i.later);

describe('빌드 55 확인표',()=>{
 it('빌드 56 바로 아래에 남아 있다(맨 위·최신은 buildChecklist56.test)',()=>{
  expect(BUILD_CHECKS.findIndex(b=>b.build===55)).toBe(BUILD_CHECKS.findIndex(b=>b.build===56)+1);expect(latestBuild()).toBeGreaterThan(55);
 });
 it('5분 줄은 24개, 번호가 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now).toHaveLength(24);
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:24},(_,k)=>k+1));
  expect(later.length).toBeGreaterThanOrEqual(10);
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b55.items.findIndex(i=>i.later)).toBe(24);
 });
 it('시간 사용은 맨 끝 23·24번 한 쌍(공부를 시작하면 저절로 꺼져서, Grace 리뷰), 자기 점검 줄 id는 그대로',()=>{
  expect(now[22].id).toBe('time-use-start');expect(now[23].id).toBe('time-use-end');
  expect(now[22].how).toContain('공부는 시작하지 말고');
  expect(now.find(i=>i.id==='rule-switches')!.how).toContain('시간 사용이 꺼진 상태에서');
  expect(now.some(i=>i.id==='self-check')).toBe(true);
  expect(later.some(i=>i.id==='later-landscape-celebration')).toBe(true);
 });
 it('대표님 화면에 커밋 해시·브랜치 이름이 섞이지 않는다',()=>{
  const text=JSON.stringify(b55);
  expect(text).not.toMatch(/\b[0-9a-f]{7}\b|fix\/|feature\/|develop/);
 });
 it('PM 글: 수는 5분 줄만 세고, 나중에 할 것은 아래에 따로',()=>{
  const state={'wallet-26':{ok:true,note:''},'later-mic':{ok:false,note:'일기에서 끊김'}};
  const text=buildCheckReport(b55,state,new Date(2026,10,9));
  expect(text).toContain('됨 1 · 안 됨 0 · 미확인 23');
  const [head,tail]=text.split('나중에 할 것 (수에 넣지 않음):');
  expect(head).toContain('✓ 1 · 설치 직후 시간 보관함');
  expect(tail).toContain('✗ 나중에 · 일기 마이크 — 일기에서 끊김');
  expect(head).not.toContain('나중에 ·');
 });
 it('나중에 할 것이 없는 옛 빌드 글은 그대로',()=>{
  const b54=BUILD_CHECKS.find(b=>b.build===54)!;
  expect(buildCheckReport(b54,{},new Date(2026,10,9))).not.toContain('나중에 할 것');
 });
});
