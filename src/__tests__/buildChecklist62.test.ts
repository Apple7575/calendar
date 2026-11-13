// 빌드 62 앱 안 확인표: 홈 정리·일정 팝업·장면별 친구·학습 탭·ⓘ·통근 설정 카드.
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b62=BUILD_CHECKS.find(b=>b.build===62)!;
const now=b62.items.filter(i=>!i.later),later=b62.items.filter(i=>i.later);

describe('빌드 62 확인표',()=>{
 it('목록에 남아 있다',()=>{
  expect(BUILD_CHECKS.some(b=>b.build===62)).toBe(true);expect(latestBuild()).toBeGreaterThanOrEqual(62);
 });
 it('지금 볼 줄은 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b62.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('합친 변경마다 줄이 있고, 동물 동작 줄은 없다',()=>{
  const ids=b62.items.map(i=>i.id);
  for(const id of ['self-check','home-top-compact','home-bookmark-accent','home-more-menu','today-schedule-popup','scene-friends','study-deck-menu','study-focus-subject','tips-everywhere','commute-settings-card','eye-highlights'])expect(ids).toContain(id);
  expect(b62.items.find(i=>i.id==='self-check')!.how).toContain('빌드 62');
  expect(new Set(ids).size).toBe(ids.length);
 });
});
