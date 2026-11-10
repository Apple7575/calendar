// BL-78 틀: 빌드 58 앱 안 확인표 — 지금 볼 줄과 "나중에"를 나눈다. 실제로 merge된 카드의 줄만(BL-101·79·92·88·91·102는 없음).
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b58=BUILD_CHECKS.find(b=>b.build===58)!;
const now=b58.items.filter(i=>!i.later),later=b58.items.filter(i=>i.later);

describe('빌드 58 확인표',()=>{
 it('빌드 58 항목이 있고 최신 빌드 이상이다',()=>{
  expect(BUILD_CHECKS.some(b=>b.build===58)).toBe(true);expect(latestBuild()).toBeGreaterThanOrEqual(58);
 });
 it('지금 볼 줄은 번호가 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.length).toBeGreaterThanOrEqual(1);
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b58.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('자기 점검이 맨 앞이고 빌드 58을 가리킨다',()=>{
  expect(now[0].id).toBe('self-check');expect(now[0].how).toContain('빌드 58');
 });
 it('merge된 카드의 줄이 있고 빠진 카드의 줄은 없다',()=>{
  const ids=b58.items.map(i=>i.id);
  for(const id of ['start-cat','raised-feel','otter-joy','shine-once','tab-fade','strange-keyboard','focus-noise-stop','subject-other','pack-make','word-grade-feel','word-undo'])expect(ids).toContain(id);
  expect(ids.some(id=>/gpt|import/i.test(id))).toBe(false);
  expect(new Set(ids).size).toBe(ids.length);
 });
});
