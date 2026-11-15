// 빌드 70 앱 안 확인표: 집중 새 디자인(첫 화면·과목 추가/관리·수능 빠짐·계획 시트·⋯ 메뉴와 마치기 시트).
import {BUILD_CHECKS,latestBuild} from '../lib/buildChecklist';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const b70=BUILD_CHECKS.find(b=>b.build===70)!;
const now=b70.items.filter(i=>!i.later),later=b70.items.filter(i=>i.later);

describe('빌드 70 확인표',()=>{
 it('맨 위에 있고 최신 빌드다',()=>{
  expect(BUILD_CHECKS[0].build).toBe(70);expect(latestBuild()).toBe(70);
 });
 it('지금 볼 줄은 1부터 차례로, 나중에 할 것은 뒤에 따로',()=>{
  expect(now.map(i=>Number(i.title.split(' · ')[0]))).toEqual(Array.from({length:now.length},(_,k)=>k+1));
  expect(later.every(i=>i.title.startsWith('나중에 · '))).toBe(true);
  if(later.length)expect(b70.items.findIndex(i=>i.later)).toBe(now.length);
 });
 it('첫 줄은 빌드 70 자동 확인이고, 바뀐 것마다 줄이 있고 id가 겹치지 않는다',()=>{
  const ids=b70.items.map(i=>i.id);
  expect(b70.items[0]).toMatchObject({id:'self-check'});expect(b70.items[0].how).toContain('빌드 70');
  for(const id of ['focus-home','focus-subject-add','focus-no-suneung','focus-plan-sheet','focus-menu-quit-sheet'])expect(ids).toContain(id);
  expect(new Set(ids).size).toBe(ids.length);
 });
 it('줄 글: 첫 화면, 색 없는 과목 추가, 수능 기록은 남음, 계획 저장 · +1분, 두 번 눌러야 마침',()=>{
  const how=(id:string)=>b70.items.find(i=>i.id===id)!.how!;
  expect(how('focus-home')).toContain('집중 ›');
  expect(how('focus-subject-add')).toContain('색 고르기 없음');expect(how('focus-subject-add')).toContain('숨겨도 그 과목 기록은 남나요');
  expect(how('focus-no-suneung')).toContain('예전 수능 공부 기록');
  expect(how('focus-plan-sheet')).toContain('계획 저장 · +1분');
  expect(how('focus-menu-quit-sheet')).toContain('한 번 더 눌러야만 마치고');
  expect(b70.notes?.some(n=>n.includes('타이머 화면 자체')&&n.includes('바뀌지 않았어요'))).toBe(true);
 });
});
