// 빌드 63 앱 안 확인표: 팟캐스트형 긴 라디오(문장별 녹음·어려운 단어·꾹 눌러 고르기)·배속 목소리·배움 탭.
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b63=BUILD_CHECKS.find(b=>b.build===63)!;
const now=b63.items.filter(i=>!i.later),later=b63.items.filter(i=>i.later);

describe('빌드 63 확인표',()=>{
 it('64 바로 아래에 남아 있다',()=>{
  expect(BUILD_CHECKS.some(b=>b.build===63)).toBe(true);expect(latestBuild()).toBeGreaterThan(63);
 });
 it('지금 볼 줄은 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  expect(b63.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('합친 변경마다 줄이 있고 id가 겹치지 않는다',()=>{
  const ids=b63.items.map(i=>i.id);
  for(const id of ['self-check','radio-podcast','radio-sentence-clips','radio-prep-words','radio-drag-word','radio-shadowing','radio-speed-pitch','learn-tab','slow-words','black-cat-six','handwriting-failed-photo','korean-line-break','later-learn-gpt','later-word-meaning'])expect(ids).toContain(id);
  expect(b63.items.find(i=>i.id==='self-check')!.how).toContain('빌드 63');
  expect(new Set(ids).size).toBe(ids.length);
 });
});
