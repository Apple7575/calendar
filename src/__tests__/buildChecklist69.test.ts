// 빌드 69 앱 안 확인표: 말하기 질문 읽어 주기(서버 목소리·기기 캐시·설정 끄기). speaking-coach 서버 배포가 필요하다.
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b69=BUILD_CHECKS.find(b=>b.build===69)!;
const now=b69.items.filter(i=>!i.later),later=b69.items.filter(i=>i.later);

describe('빌드 69 확인표',()=>{
 it('맨 위에 있고 최신 빌드다',()=>{
  expect(BUILD_CHECKS[0].build).toBe(69);expect(latestBuild()).toBe(69);
 });
 it('지금 볼 줄은 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  if(later.length)expect(b69.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('질문 읽어 주기 줄이 있고, 서버 배포 안내가 있고, id가 겹치지 않는다',()=>{
  const ids=b69.items.map(i=>i.id);
  for(const id of ['self-check','speaking-read-question','speaking-read-question-stop','speaking-read-question-cache','speaking-read-question-setting','speaking-read-question-detail','speaking-read-question-radio'])expect(ids).toContain(id);
  expect(b69.items.find(i=>i.id==='self-check')!.how).toContain('빌드 69');
  expect(b69.items.some(i=>i.title.includes('질문 읽어 주기'))).toBe(true);
  expect(b69.notes?.some(n=>n.includes('speaking-coach')&&n.includes('배포'))).toBe(true);
  expect(new Set(ids).size).toBe(ids.length);
 });
 it('긴 라디오 ⏮ 규칙과 문장 사이 깜빡임 없음 줄이 있다',()=>{
  const prev=b69.items.find(i=>i.id==='radio-previous-restart')!,flash=b69.items.find(i=>i.id==='radio-no-loading-flash')!;
  expect(prev.how).toContain('2초 넘게 들었으면 그 문장 처음, 아니면 이전 문장');
  expect(flash.title).toContain('깜빡임 없음');expect(flash.how).toContain('불러오는 중');
 });
});
