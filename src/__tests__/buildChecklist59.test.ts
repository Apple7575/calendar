// 빌드 59 앱 안 확인표: 지금 볼 줄과 "나중에"를 나눈다. merge된 카드의 줄만(BL-131은 빌드 60).
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b59=BUILD_CHECKS.find(b=>b.build===59)!;
const now=b59.items.filter(i=>!i.later),later=b59.items.filter(i=>i.later);

describe('빌드 59 확인표',()=>{
 it('맨 위에 있고 최신 빌드다',()=>{
  expect(BUILD_CHECKS.some(b=>b.build===59)).toBe(true);expect(latestBuild()).toBeGreaterThanOrEqual(59);
 });
 it('지금 볼 줄은 번호가 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.length).toBeGreaterThanOrEqual(1);
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b59.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('대표님이 정한 움직임 줄이 맨 위이고, 자기 점검은 빌드 59를 가리킨다',()=>{
  expect(now[0].id).toBe('idle-motion-together');
  expect(b59.items.find(i=>i.id==='self-check')!.how).toContain('빌드 59');
 });
 it('merge된 카드의 줄이 있고 빠진 카드의 줄은 없다',()=>{
  const ids=b59.items.map(i=>i.id);
  for(const id of ["idle-motion-together","self-check","instant-step","instant-start","instant-buttons","handwriting-wait","streak-rescue-play","streak-widget","black-cat","friend-greeting","button-nudge","memory-picture","speaking-yesterday","gpt-import","gpt-time","step-howto","street-word","my-words","reward-copy","long-radio-sync","album-grid","later-radio-screen-off","later-radio-interrupt","later-album-sunday","later-desk-tag","later-review-balance","later-night-check","later-save-fail"])expect(ids).toContain(id);
  expect(ids.some(id=>/small-goal/i.test(id))).toBe(false);
  expect(new Set(ids).size).toBe(ids.length);
 });
});
