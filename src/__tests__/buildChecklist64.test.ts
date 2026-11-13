// 빌드 64 앱 안 확인표: 라디오 피드백 7건·긴 라디오 보라색·링크 라디오.
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b64=BUILD_CHECKS.find(b=>b.build===64)!;
const now=b64.items.filter(i=>!i.later),later=b64.items.filter(i=>i.later);

describe('빌드 64 확인표',()=>{
 it('맨 위에 있고 최신 빌드다',()=>{
  expect(BUILD_CHECKS[0].build).toBe(64);expect(latestBuild()).toBe(64);
 });
 it('지금 볼 줄은 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b64.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('합친 변경마다 줄이 있고 id가 겹치지 않는다',()=>{
  const ids=b64.items.map(i=>i.id);
  for(const id of ['self-check','commute-bottom-bar','long-radio-smooth','long-radio-settings','long-radio-look','link-radio-make','link-radio-program','strange-sheet','later-link-no-captions'])expect(ids).toContain(id);
  expect(b64.items.find(i=>i.id==='self-check')!.how).toContain('빌드 64');
  expect(new Set(ids).size).toBe(ids.length);
 });
});
