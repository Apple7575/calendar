// 빌드 68 앱 안 확인표: 말하기 기록·모범답안 + 긴 라디오 팟캐스트식 개편·문장 끊김 + 쓴 시간 벌점 없음.
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b68=BUILD_CHECKS.find(b=>b.build===68)!;
const now=b68.items.filter(i=>!i.later),later=b68.items.filter(i=>i.later);

describe('빌드 68 확인표',()=>{
 it('목록에 남아 있다',()=>{
  expect(BUILD_CHECKS.some(b=>b.build===68)).toBe(true);expect(latestBuild()).toBeGreaterThanOrEqual(68);
 });
 it('지금 볼 줄은 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b68.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('합친 변경마다 줄이 있고 id가 겹치지 않는다',()=>{
  const ids=b68.items.map(i=>i.id);
  for(const id of ['self-check','tabbar-glass','speaking-home','speaking-session','speaking-inline-edit','speaking-result','speaking-read','speaking-history','speaking-custom','radio-shadow','radio-lyrics-dock','later-link-questions'])expect(ids).toContain(id);
  expect(b68.items.find(i=>i.id==='self-check')!.how).toContain('빌드 68');
  expect(new Set(ids).size).toBe(ids.length);
 });
});
