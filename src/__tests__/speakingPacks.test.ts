const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockStore.get(k)??null,setItem:async(k:string,v:string)=>{mockStore.set(k,v)}}}));
import {emptyData} from '../lib/routineModel';
import {attachSpeakingFeedback,nextSpeakingQuestion,saveSpeakingAnswer,settleSpeaking,speakingRecords} from '../lib/speaking';
import {speakingCharWeight} from '../lib/speakingTopics';
import {makePackId,parsePackQuestions,SPEAKING_PACK_LIMITS as L,SPEAKING_PACKS_KEY} from '../lib/speakingPacks';

/** A fresh copy is the app opened again: only what was saved remains. */
const fresh=()=>{let m:typeof import('../lib/speakingPacks');jest.isolateModules(()=>{m=require('../lib/speakingPacks')});return m!};
const flush=()=>new Promise(r=>setImmediate(r));
const q=(n:number)=>Array.from({length:n},(_,i)=>'질문 '+(i+1)+' 은 무엇인가요').join('\n');
const draft=(over={})=>({name:'내 면접',language:'ko' as const,text:'자기소개를 해 주세요\n가장 힘들었던 일은요',...over});
beforeEach(()=>mockStore.clear());

describe('reading pasted questions',()=>{
 test.each([['1. 첫 질문'],['1) 첫 질문'],['12)첫 질문'],['Q1. 첫 질문'],['q3) 첫 질문'],['1번. 첫 질문'],['- 첫 질문'],['• 첫 질문'],['  3.  첫 질문  ']])('takes the number off: %s',line=>{
  expect(parsePackQuestions(line).questions).toEqual(['첫 질문']);
 });
 test.each([['1.5배 빠른 이유는 무엇인가요'],['2024년에 무엇을 했나요'],['3 days ago what happened?'],['-5도일 때 어떻게 하나요'],['3번 출구는 어디인가요'],['Q1 revenue fell, why?']])('a number that belongs to the question stays: %s',line=>{
  expect(parsePackQuestions(line).questions).toEqual([line]);
 });
 test('each line is one question and blank lines are skipped',()=>{
  expect(parsePackQuestions('하나\r\n\r\n  \n둘\n').questions).toEqual(['하나','둘']);
 });
 test('the same question stays once, however it was numbered or spaced',()=>{
  expect(parsePackQuestions('1. 같은 질문\n2. 같은  질문\n다른 질문').questions).toEqual(['같은 질문','다른 질문']);
 });
 test('300 characters fit',()=>{
  expect(parsePackQuestions('가'.repeat(L.questionChars)).problem).toBeUndefined();
 });
 test('a longer line is never cut: it is named and blocks saving',()=>{
  const r=parsePackQuestions('첫 줄\n\n'+'가'.repeat(L.questionChars+1)+'\n끝');
  expect(r.problem).toBe('tooLongLine');
  expect(r.line).toBe(3);
 });
 test('the number does not count toward the 300',()=>{
  expect(parsePackQuestions('1. '+'가'.repeat(L.questionChars)).problem).toBeUndefined();
 });
 test('no question is a problem',()=>{
  expect(parsePackQuestions('  \n1. \n').problem).toBe('empty');
 });
 test('30 questions fit and 31 do not',()=>{
  expect(parsePackQuestions(q(30)).problem).toBeUndefined();
  expect(parsePackQuestions(q(31)).problem).toBe('tooMany');
 });
 test('duplicates are removed before counting',()=>{
  expect(parsePackQuestions(q(30)+'\n질문 1 은 무엇인가요').problem).toBeUndefined();
 });
 test('a paste over the box limit is a problem',()=>{
  expect(parsePackQuestions('가\n'.repeat(L.pasteChars)).problem).toBe('tooLongText');
 });
});

describe('saving packs on this phone',()=>{
 test('a pack survives closing the app',async()=>{
  const first=fresh();await first.loadSpeakingPacks();
  const made=await first.addSpeakingPack(draft());
  expect(made.ok).toBe(true);await flush();
  const again=fresh();await again.loadSpeakingPacks();
  expect(again.speakingPacks().map(p=>[p.name,p.language,p.questions])).toEqual([['내 면접','ko',['자기소개를 해 주세요','가장 힘들었던 일은요']]]);
 });
 test('it is kept in its own key, outside routine data',async()=>{
  const m=fresh();await m.loadSpeakingPacks();await m.addSpeakingPack(draft());await flush();
  expect([...mockStore.keys()]).toEqual([SPEAKING_PACKS_KEY]);
  expect(SPEAKING_PACKS_KEY).toBe('speaking.packs.v1');
 });
 test.each([['',  'name'],['가'.repeat(L.nameChars+1),'name']])('a bad name is refused: %j',async(name,problem)=>{
  const m=fresh();await m.loadSpeakingPacks();
  expect(await m.addSpeakingPack(draft({name}))).toMatchObject({ok:false,problem});
 });
 test('20 characters fit in a name',async()=>{
  const m=fresh();await m.loadSpeakingPacks();
  expect((await m.addSpeakingPack(draft({name:'가'.repeat(L.nameChars)}))).ok).toBe(true);
 });
 test('a question problem is passed back and nothing is saved',async()=>{
  const m=fresh();await m.loadSpeakingPacks();
  expect(await m.addSpeakingPack(draft({text:'가'.repeat(L.questionChars+1)}))).toMatchObject({ok:false,problem:'tooLongLine',line:1});
  expect(m.speakingPacks()).toEqual([]);
 });
 test('five packs fit and a sixth does not',async()=>{
  const m=fresh();await m.loadSpeakingPacks();
  for(let i=0;i<L.maxPacks;i++)expect((await m.addSpeakingPack(draft({name:'묶음'+i}))).ok).toBe(true);
  expect(await m.addSpeakingPack(draft({name:'여섯'}))).toMatchObject({ok:false,problem:'tooManyPacks'});
 });
 test.each(['not json','null','{"a":1}'])('a broken saved value opens as an empty list with a notice: %s',async bad=>{
  mockStore.set(SPEAKING_PACKS_KEY,bad);
  const m=fresh();await m.loadSpeakingPacks();
  expect(m.speakingPacks()).toEqual([]);
  expect(m.speakingPacksBroken()).toBe(true);
 });
 test('nothing saved yet is not broken',async()=>{
  const m=fresh();await m.loadSpeakingPacks();
  expect(m.speakingPacksBroken()).toBe(false);
 });
 test('saved values are checked again when read',async()=>{
  const good={id:makePackId('ko','g'),name:'좋음',language:'ko',questions:['질문']};
  mockStore.set(SPEAKING_PACKS_KEY,JSON.stringify([good,null,{...good,id:'other'},{...good,id:makePackId('ko','n'),name:'가'.repeat(21)},{...good,id:makePackId('ko','l'),questions:['가'.repeat(301)]},{...good,id:makePackId('ko','e'),questions:[]},{...good,id:makePackId('en','x'),language:'ko'},{...good,id:makePackId('ko','m'),questions:Array(31).fill('q')}]));
  const m=fresh();await m.loadSpeakingPacks();
  expect(m.speakingPacks().map(p=>p.name)).toEqual(['좋음']);
 });
 test('more than five saved are read as the first five',async()=>{
  mockStore.set(SPEAKING_PACKS_KEY,JSON.stringify(Array.from({length:7},(_,i)=>({id:makePackId('ko','p'+i),name:'묶음'+i,language:'ko',questions:['질문']}))));
  const m=fresh();await m.loadSpeakingPacks();
  expect(m.speakingPacks()).toHaveLength(L.maxPacks);
 });
});

describe('a pack is asked like a fixed-question topic',()=>{
 const setUp=async(language:'ko'|'en'='ko')=>{const m=fresh();await m.loadSpeakingPacks();const r=await m.addSpeakingPack(draft({language}));if(!r.ok)throw new Error('add');return {m,pack:r.pack,topic:m.speakingPackTopic(r.pack.id)!}};
 test('its questions are asked word for word, with no AI brief',async()=>{
  const {topic}=await setUp();
  expect(topic.questions).toEqual(['자기소개를 해 주세요','가장 힘들었던 일은요']);
  expect(topic.aiBrief).toBeUndefined();
  expect(topic.askTopic).toBeUndefined();
 });
 test('an unknown id is no topic',async()=>{
  const m=fresh();await m.loadSpeakingPacks();
  expect(m.speakingPackTopic(makePackId('ko','none'))).toBeUndefined();
  expect(m.speakingPackTopic('japanese')).toBeUndefined();
 });
 test('it asks what has not been answered today',async()=>{
  const {topic}=await setUp(),key='2026-11-09',first=nextSpeakingQuestion(emptyData(),topic,key)!;
  const d=saveSpeakingAnswer(emptyData(),{id:'r',topicId:topic.id,topicTitle:topic.title,question:first,answer:'답',seconds:1},Date.parse(key+'T03:00:00Z'));
  expect(nextSpeakingQuestion(d,topic,key)).not.toBe(first);
 });
 test('English packs speak English and Korean packs Korean',async()=>{
  expect((await setUp('en')).topic.language).toBe('en-US');
  expect((await setUp('ko')).topic.language).toBe('ko-KR');
 });
 test('weight comes from the id alone, so it holds before packs load and after one is deleted',()=>{
  expect(speakingCharWeight(makePackId('en','a'))).toBe(.5);
  expect(speakingCharWeight(makePackId('ko','a'))).toBe(1);
  expect(speakingCharWeight('japanese')).toBe(2);
  expect(speakingCharWeight('pack-xx-a')).toBe(1);
 });
 test('an English pack answer counts half, rounded down',()=>{
  const at=Date.parse('2026-11-09T03:00:00Z'),id=makePackId('en','a');
  let d=saveSpeakingAnswer(emptyData(),{id:'r',topicId:id,topicTitle:'t',question:'q',answer:'abcdefg',seconds:1},at);
  d=attachSpeakingFeedback(d,'r',{good:'g',missed:'m',followUp:'f'},{relevant:true,repetitive:false});
  expect(speakingRecords(settleSpeaking(d,'r',undefined,at))[0].creditedChars).toBe(3);
 });
});

describe('deleting a pack',()=>{
 const at=Date.parse('2026-11-09T03:00:00Z');
 const made=async()=>{const m=fresh();await m.loadSpeakingPacks();const r=await m.addSpeakingPack(draft());if(!r.ok)throw new Error('add');return {m,id:r.pack.id}};
 test('an answer not finished keeps it',async()=>{
  const {m,id}=await made(),d=saveSpeakingAnswer(emptyData(),{id:'r',topicId:id,topicTitle:'t',question:'q',answer:'답',seconds:1},at);
  expect(await m.deleteSpeakingPack(d,id)).toBe(false);
  expect(m.speakingPacks()).toHaveLength(1);
 });
 test('finished answers do not, and the deletion lasts',async()=>{
  const {m,id}=await made();
  let d=saveSpeakingAnswer(emptyData(),{id:'r',topicId:id,topicTitle:'t',question:'q',answer:'답',seconds:1},at);
  d=settleSpeaking(d,'r',undefined,at);
  expect(await m.deleteSpeakingPack(d,id)).toBe(true);await flush();
  const again=fresh();await again.loadSpeakingPacks();
  expect(again.speakingPacks()).toEqual([]);
 });
});
