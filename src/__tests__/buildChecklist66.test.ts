// 빌드 66 앱 안 확인표: 비디오 탭(오늘의 영상·+ 링크 저장·유튜브 빨강) + 입장 체크·벌점 기록·단어 카드 속도.
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b66=BUILD_CHECKS.find(b=>b.build===66)!;
const now=b66.items.filter(i=>!i.later),later=b66.items.filter(i=>i.later);

describe('빌드 66 확인표',()=>{
 it('목록에 있고 최신 빌드는 66 이상이다',()=>{
  expect(BUILD_CHECKS.some(b=>b.build===66)).toBe(true);expect(latestBuild()).toBeGreaterThanOrEqual(66);
 });
 it('지금 볼 줄은 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b66.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('합친 변경마다 줄이 있고 id가 겹치지 않는다',()=>{
  const ids=b66.items.map(i=>i.id);
  for(const id of ['self-check','video-tab','video-link-plus','video-connect','video-play','video-time','gate-ticket','penalty-history','card-speed','later-video-summary','later-video-4am'])expect(ids).toContain(id);
  expect(b66.items.find(i=>i.id==='self-check')!.how).toContain('빌드 66');
  expect(new Set(ids).size).toBe(ids.length);
 });
});
