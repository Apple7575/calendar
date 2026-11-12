// 빌드 61 앱 안 확인표: 축하 친구 크기·위쪽 토스트·책갈피 B안·ⓘ 툴팁·통근 라디오 C안.
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b61=BUILD_CHECKS.find(b=>b.build===61)!;
const now=b61.items.filter(i=>!i.later),later=b61.items.filter(i=>i.later);

describe('빌드 61 확인표',()=>{
 it('맨 위에 있고 최신 빌드다',()=>{
  expect(BUILD_CHECKS.some(b=>b.build===61)).toBe(true);expect(latestBuild()).toBeGreaterThanOrEqual(61);
 });
 it('지금 볼 줄은 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b61.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('이번에 합친 변경마다 줄이 있고, 동물 등록은 없다',()=>{
  const ids=b61.items.map(i=>i.id);
  for(const id of ['self-check','reward-friend-small','toast-top','bookmark-plan-b','info-tips','commute-radio-c'])expect(ids).toContain(id);
  expect(b61.items.find(i=>i.id==='self-check')!.how).toContain('빌드 61');
  expect(ids.some(id=>/animal|idle|cat/i.test(id))).toBe(false);
  expect(new Set(ids).size).toBe(ids.length);
 });
});
