// 11/19 #QW5ZK AI 연결 상태(이 폰에 마지막 호출 결과만) · #9KUBV 글 안 괄호 읽기 → 한자 위 요미가나.
import {foldInlineReadings} from '../features/routine/speaking/inlineReadings';
import {rubyText} from '../../supabase/functions/_shared/speakingRuby';

const mockStore=new Map<string,string>();
const mockInvoke=jest.fn();
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockStore.get(k)??null,setItem:async(k:string,v:string)=>{mockStore.set(k,v)}}}));
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:async()=>({data:{user:{id:'u'}},error:null})},functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));
const load=()=>{let api:typeof import('../lib/speakingApi'),st:typeof import('../lib/speakingAiStatus');jest.isolateModules(()=>{api=require('../lib/speakingApi');st=require('../lib/speakingAiStatus')});return {api:api!,st:st!}};
const DAY='2026-11-19';
const ok={good:'좋아요.',missed:'이유가 없어요.',followUp:'왜요?',relevant:true,repetitive:false};

beforeEach(()=>{mockStore.clear();mockInvoke.mockReset()});

describe('AI 연결 상태',()=>{
 test('nothing called yet says so',async()=>{
  const {st}=load();
  expect(st.aiStatusLines(await st.loadSpeakingAiStatus())).toMatchObject({ok:null,title:'아직 AI를 부른 기록이 없어요'});
 });
 test('a failure keeps the server message with its code, and the last success time; a later success clears the error',async()=>{
  const {api,st}=load();
  mockInvoke.mockResolvedValueOnce({data:ok,error:null});
  await api.coachSpeakingAnswer(DAY,'질문','답');
  let s=await st.loadSpeakingAiStatus();
  expect(s.last).toMatchObject({ok:true,mode:'feedback'});expect(s.lastOkAt).toBe(s.last!.at);
  const okAt=s.lastOkAt;
  mockInvoke.mockResolvedValueOnce({data:null,error:{context:{status:502,json:async()=>({message:'AI에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요. (400 invalid_request_error)'})}}});
  await expect(api.coachSpeakingAnswer(DAY,'질문','답')).rejects.toThrow('(400 invalid_request_error)');
  s=await st.loadSpeakingAiStatus();
  expect(s.last).toMatchObject({ok:false,mode:'feedback',status:502,message:'AI에 연결하지 못했어요. 잠시 뒤 다시 시도해 주세요. (400 invalid_request_error)'});
  expect(s.lastOkAt).toBe(okAt);
  const lines=st.aiStatusLines(s);
  expect(lines.ok).toBe(false);expect(lines.title).toBe('마지막 연결 실패');
  expect(lines.lines.join('\n')).toContain('(400 invalid_request_error)');expect(lines.lines.join('\n')).toContain('상태 코드 502');expect(lines.lines.join('\n')).toContain('마지막 성공');
  // 이 폰에 남아서 앱을 다시 켜도 보인다
  expect(JSON.parse(mockStore.get(st.SPEAKING_AI_STATUS_KEY)!).last.ok).toBe(false);
  mockInvoke.mockResolvedValueOnce({data:ok,error:null});
  await api.coachSpeakingAnswer(DAY,'질문','답');
  expect(st.aiStatusLines(await st.loadSpeakingAiStatus()).ok).toBe(true);
 });
 test('a reply of the wrong shape counts as a failure',async()=>{
  const {api,st}=load();
  mockInvoke.mockResolvedValueOnce({data:{good:''},error:null});
  await expect(api.coachSpeakingAnswer(DAY,'질문','답')).rejects.toThrow('형식');
  expect((await st.loadSpeakingAiStatus()).last?.ok).toBe(false);
 });
 test('the daily limit is not a connection result',async()=>{
  const {api,st}=load();
  mockStore.set('speaking.ai.calls.v1',JSON.stringify({day:DAY,count:100}));
  await expect(api.coachSpeakingAnswer(DAY,'질문','답')).rejects.toThrow('100회');
  expect((await st.loadSpeakingAiStatus()).last).toBeUndefined();
  expect(mockInvoke).not.toHaveBeenCalled();
 });
});

describe('글 안 괄호 읽기 → 한자 위 작은 읽기',()=>{
 test('kanji followed by a kana reading in brackets becomes a ruby piece and the brackets leave the text',()=>{
  const f=foldInlineReadings([{t:'具体的（ぐたいてき）な例と料理(りょうり)が好き。'}]);
  expect(rubyText(f)).toBe('具体的な例と料理が好き。');
  expect(f.filter(x=>x.r)).toEqual([{t:'具体的',r:'ぐたいてき',lv:'h'},{t:'料理',r:'りょうり',lv:'h'}]);
 });
 test('a reading right after a piece that already has one is dropped; other brackets stay',()=>{
  const f=foldInlineReadings([{t:'週末',r:'しゅうまつ',lv:'e'},{t:'（しゅうまつ）は(A案)です。'}]);
  expect(rubyText(f)).toBe('週末は(A案)です。');
  expect(f[0]).toEqual({t:'週末',r:'しゅうまつ',lv:'e'});
 });
 test('text with no bracket readings is unchanged',()=>{
  expect(foldInlineReadings([{t:'今日は晴れ。'}])).toEqual([{t:'今日は晴れ。'}]);
 });
});

test('the server asks for no bracket readings in Japanese only',()=>{
 const {JA_STYLE,modelSystem,KO_STYLE}=require('../../supabase/functions/_shared/speakingFeedback');
 const {guidedModelSystem,resolveGuide}=require('../../supabase/functions/_shared/speakingGuides');
 const src=require('fs').readFileSync(require('path').join(__dirname,'../../supabase/functions/speaking-coach/index.ts'),'utf8');
 expect(JA_STYLE).toMatch(/Never write kana readings in brackets/);expect(modelSystem('ja-JP')).toMatch(/Never write kana readings in brackets/);
 expect(guidedModelSystem(resolveGuide('japanese'),'ja-JP')).toMatch(/Never write kana readings in brackets/);
 expect(KO_STYLE).not.toMatch(/kana readings/);expect(modelSystem('ko-KR')).not.toMatch(/kana readings/);expect(guidedModelSystem(resolveGuide('japanese'),'ko-KR')).not.toMatch(/kana readings/);
 expect(src).toContain("input.language==='ja-JP'?NO_INLINE_READING:''");
});
