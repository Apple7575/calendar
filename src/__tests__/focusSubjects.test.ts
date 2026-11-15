// 11/16 집중 과목: 수능 빠짐(기록은 남음), 내 과목 추가·이름 바꾸기·숨기기·순서, 이 기기 저장.
import {SUBJECTS} from '../lib/bookStudy';
import {FOCUS_COVERS,RETIRED_SUBJECTS,SUBJECT_NAME_MAX,USER_SUBJECTS_KEY,addUserSubject,focusSubjectList,moveUserSubject,parseUserSubjects,renameUserSubject,setUserSubjectHidden,subjectCover,subjectNameProblem,type UserSubject} from '../lib/focusSubjects';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));

const mine=(over:Partial<UserSubject>={}):UserSubject=>({id:'u1',name:'정보처리기사 실기',cover:'default',at:1,...over});

describe('기본 과목',()=>{
 it('수능이 빠지고 넷이 남는다',()=>{
  expect([...SUBJECTS]).toEqual(['전기공사기사 실기','일본어','영어','기타']);
  expect(RETIRED_SUBJECTS).toContain('수능');
 });
 it('하루 순서에 수능이 남아 있어도 목록에는 안 나오고, 진행 중인 과목이 수능이면 남는다',()=>{
  expect(focusSubjectList({habitSubjects:['전기공사기사 실기','수능']})).toEqual(['전기공사기사 실기','일본어','영어','기타']);
  expect(focusSubjectList({habitSubjects:['수능'],current:'수능'})).toContain('수능');
 });
 it('내 과목(숨김 제외) → 하루 순서 과목 → 진행 중 과목 순서, 겹침 없이',()=>{
  const list=[mine(),mine({id:'u2',name:'한국사',hidden:true}),mine({id:'u3',name:'토익',cover:'lang'})];
  expect(focusSubjectList({userSubjects:list,habitSubjects:['책 읽기','영어','한국사'],current:'옛 과목'})).toEqual(['전기공사기사 실기','일본어','영어','기타','정보처리기사 실기','토익','책 읽기','옛 과목']);
  // 숨긴 과목이라도 지금 진행 중이면 남긴다.
  expect(focusSubjectList({userSubjects:list,current:'한국사'})).toContain('한국사');
 });
 it('표지: 기본 과목은 말하기 표지, 내 과목은 고른 표지, 그 밖은 기본 표지',()=>{
  expect(subjectCover('전기공사기사 실기',[])).toBe('speaking:electrical-engineer');
  expect(subjectCover('일본어',[])).toBe('speaking:japanese');
  expect(subjectCover('영어',[])).toBe('speaking:english-interview');
  expect(subjectCover('기타',[])).toBe('speaking:other');
  expect(subjectCover('토익',[mine({name:'토익',cover:'lang'})])).toBe('speaking:english-interview');
  expect(subjectCover('수능',[])).toBe('speaking:default');
  expect(FOCUS_COVERS.map(c=>c.label)).toEqual(['기본','자격증','어학','그 밖']);
 });
});

describe('내 과목 규칙',()=>{
 it('이름은 다듬어 1~20자, 기본·내 과목과 대소문자 상관없이 겹치지 않게',()=>{
  expect(subjectNameProblem('  ',[])).toBe('과목 이름을 적어 주세요.');
  expect(subjectNameProblem('가'.repeat(SUBJECT_NAME_MAX+1),[])).toContain('20자');
  expect(subjectNameProblem(' 일본어 ',[])).toBe('기본 과목에 같은 이름이 있어요.');
  expect(subjectNameProblem('toeic',[mine({name:'TOEIC'})])).toBe('이미 있는 과목이에요.');
  expect(subjectNameProblem('한국사',[mine({name:'한국사',hidden:true})])).toContain('숨긴 과목');
  expect(subjectNameProblem('수능',[])).toBeNull();
  const next=addUserSubject([],'  정보처리기사 실기 ','cert','id-1',5);
  expect(next).toEqual([{id:'id-1',name:'정보처리기사 실기',cover:'cert',at:5}]);
  expect(()=>addUserSubject(next,'정보처리기사 실기','default','id-2',6)).toThrow('이미 있는 과목이에요.');
 });
 it('이름 바꾸기는 자기 이름과는 겹쳐도 되고, 다른 과목과는 안 된다',()=>{
  const list=[mine(),mine({id:'u2',name:'토익'})];
  expect(renameUserSubject(list,'u1','정처기')[0].name).toBe('정처기');
  expect(()=>renameUserSubject(list,'u1','토익')).toThrow('이미 있는 과목이에요.');
  expect(()=>renameUserSubject(list,'u1','영어')).toThrow('기본 과목');
  expect(()=>renameUserSubject(list,'nope','새 이름')).toThrow('과목을 찾지 못했어요.');
 });
 it('숨기기·다시 보이기, 순서 바꾸기',()=>{
  const list=[mine(),mine({id:'u2',name:'토익'})];
  const hidden=setUserSubjectHidden(list,'u2',true);expect(hidden[1].hidden).toBe(true);
  expect('hidden' in setUserSubjectHidden(hidden,'u2',false)[1]).toBe(false);
  expect(moveUserSubject(list,'u2',-1).map(s=>s.id)).toEqual(['u2','u1']);
  expect(moveUserSubject(list,'u1',-1).map(s=>s.id)).toEqual(['u1','u2']);
 });
 it('저장된 값은 믿지 않는다: 깨진 줄·같은 이름은 빼고 읽는다',()=>{
  expect(parseUserSubjects(null)).toEqual([]);expect(parseUserSubjects('not json')).toEqual([]);
  const raw=JSON.stringify([mine(),{id:'x',name:'',cover:'default',at:1},{id:'y',name:'토익',cover:'pink',at:1},mine({id:'dup',name:' 정보처리기사 실기'}),mine({id:'h',name:'한국사',hidden:true})]);
  expect(parseUserSubjects(raw).map(s=>s.id)).toEqual(['u1','h']);
 });
});

describe('이 기기 저장(focusSubjectsStore)',()=>{
 const fresh=()=>{jest.resetModules();const m=require('@react-native-async-storage/async-storage');return {AS:m.default??m,store:require('../lib/focusSubjectsStore'),rules:require('../lib/focusSubjects')};};
 it('추가·이름 바꾸기·숨기기가 저장되고, 저장된 글을 다시 읽으면 그대로다',async()=>{
  const {AS,store,rules}=fresh();await AS.clear();
  await store.updateUserSubjects((l:UserSubject[])=>rules.addUserSubject(l,'정보처리기사','cert','a',1));
  await store.updateUserSubjects((l:UserSubject[])=>rules.renameUserSubject(l,'a','정처기'));
  await store.updateUserSubjects((l:UserSubject[])=>rules.setUserSubjectHidden(l,'a',true));
  const raw=await AS.getItem(USER_SUBJECTS_KEY);
  expect(JSON.parse(raw)).toEqual([{id:'a',name:'정처기',cover:'cert',at:1,hidden:true}]);
  expect(parseUserSubjects(raw)).toEqual(store.userSubjects());
 });
 it('규칙에 맞지 않는 추가는 저장하지 않고 이유를 돌려준다',async()=>{
  const {AS,store,rules}=fresh();await AS.clear();
  await expect(store.updateUserSubjects((l:UserSubject[])=>rules.addUserSubject(l,'영어','default','b',1))).rejects.toThrow('기본 과목');
  expect(await AS.getItem(USER_SUBJECTS_KEY)).toBeNull();expect(store.userSubjects()).toEqual([]);
 });
});
