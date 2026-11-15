// Task 5: speaking-coach v2 (improved answer, scores, progress) and mode 'model'. Old apps (no v) must see the old behaviour.
import {feedbackSchema,feedbackSchemaFor,maxCompletionTokens,modelSchema,tokenCap,v2Style,validFeedbackV2,validModel,validPrevious} from '../../supabase/functions/_shared/speakingFeedback';
const fs=require('fs'),path=require('path');
const source=fs.readFileSync(path.join(__dirname,'../../supabase/functions/speaking-coach/index.ts'),'utf8') as string;

const mockStore=new Map<string,string>();
const mockInvoke=jest.fn();
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockStore.get(k)??null,setItem:async(k:string,v:string)=>{mockStore.set(k,v)}}}));
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:async()=>({data:{user:{id:'u'}},error:null})},functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));
const api=()=>{let a:typeof import('../lib/speakingApi');jest.isolateModules(()=>{a=require('../lib/speakingApi')});return a!};

const base={good:'좋아요.',missed:'이유가 없어요.',followUp:'왜요?',relevant:true,repetitive:false};
const v2={...base,improved:'고친 답입니다.',scores:{content:3,structure:4,delivery:5},progress:''};
const ja={...v2,goodKo:'a',missedKo:'b',followUpKo:'c',improved:'直した答えです。',improvedKo:'고친 답 요지',progress:'지난번보다 좋아졌어요.'};

describe('schema',()=>{
 test('without v the schema is exactly the old one, for every language',()=>{
  for(const l of [undefined,'ko-KR','en-US','ja-JP']){
   expect(feedbackSchemaFor(l)).toEqual(feedbackSchema(l));
   expect(feedbackSchemaFor(l,1)).toEqual(feedbackSchema(l));
   expect(JSON.stringify(feedbackSchemaFor(l,undefined))).toBe(JSON.stringify(feedbackSchema(l)));
  }
 });
 test('v2 adds improved, scores, progress (all required); ja also improvedKo',()=>{
  for(const l of [undefined,'ko-KR','en-US']){
   const s=feedbackSchemaFor(l,2);
   expect(Object.keys(s.properties)).toEqual(['good','missed','followUp','relevant','repetitive','improved','scores','progress']);
   expect(s.required).toEqual(Object.keys(s.properties));
  }
  const s:any=feedbackSchemaFor('ja-JP',2);
  expect(Object.keys(s.properties)).toEqual(['good','missed','followUp','relevant','repetitive','goodKo','missedKo','followUpKo','improved','improvedKo','scores','progress']);
  expect(s.required).toEqual(Object.keys(s.properties));
  expect(s.additionalProperties).toBe(false);
  expect(s.properties.scores).toEqual({type:'object',additionalProperties:false,properties:{content:{type:'integer',minimum:1,maximum:5},structure:{type:'integer',minimum:1,maximum:5},delivery:{type:'integer',minimum:1,maximum:5}},required:['content','structure','delivery']});
 });
 test('model schema: model only, ja adds modelKo',()=>{
  expect(modelSchema('ko-KR')).toEqual({type:'object',additionalProperties:false,properties:{model:{type:'string'}},required:['model']});
  expect(modelSchema('en-US').required).toEqual(['model']);
  expect(modelSchema('ja-JP').required).toEqual(['model','modelKo']);
 });
});

describe('server limits and prompt',()=>{
 test('token caps: old unchanged, v2 3000/4000, model 3000',()=>{
  expect(tokenCap('feedback','ko-KR')).toBe(maxCompletionTokens('ko-KR'));
  expect(tokenCap('feedback','ja-JP')).toBe(2500);
  expect(tokenCap('followup','ja-JP',2)).toBe(2500);
  expect(tokenCap('feedback','ko-KR',2)).toBe(3000);
  expect(tokenCap('feedback','en-US',2)).toBe(3000);
  expect(tokenCap('feedback','ja-JP',2)).toBe(4000);
  expect(tokenCap('model','ko-KR')).toBe(3000);
  expect(tokenCap('model','ja-JP')).toBe(3000);
 });
 test('MAX_BODY is 7500 and the server only wires the shared functions',()=>{
  expect(source).toContain('MAX_BODY=7500');
  expect(source).toContain('input.v===2');
  expect(source).toContain('feedbackSchemaFor(input.language,input.v)');
  expect(source).toContain("mode==='model'");
 });
 test('v2 prompt forbids inventing, follows the language rules and handles no previous',()=>{
  expect(v2Style('ko-KR',false)).toMatch(/Never invent/);
  expect(v2Style('ko-KR',false)).toMatch(/empty string/);
  expect(v2Style('ko-KR',true)).toMatch(/previous attempt/);
  expect(v2Style('en-US',true)).toMatch(/rewritten in English/);
  expect(v2Style('en-US',true)).toMatch(/progress: one sentence in Korean/);
  expect(v2Style('ja-JP',true)).toMatch(/progress: one sentence in Korean/);
  expect(v2Style('ja-JP',true)).toMatch(/rewritten in Japanese/);
  expect(v2Style('ja-JP',true)).toMatch(/improvedKo/);
  expect(v2Style('ko-KR',true)).not.toMatch(/improvedKo/);
 });
});

describe('validFeedbackV2',()=>{
 test('accepts a good reply, empty progress without previous',()=>{
  expect(validFeedbackV2(v2,'ko-KR',false)).toBe(true);
  expect(validFeedbackV2(ja,'ja-JP',true)).toBe(true);
 });
 test('rejects scores 0, 6, 3.5 or text, and a missing score',()=>{
  for(const bad of [0,6,3.5,'3',null])expect(validFeedbackV2({...v2,scores:{...v2.scores,content:bad}},'ko-KR',false)).toBe(false);
  expect(validFeedbackV2({...v2,scores:{content:3,structure:3}},'ko-KR',false)).toBe(false);
  expect(validFeedbackV2({...v2,scores:undefined},'ko-KR',false)).toBe(false);
 });
 test('progress must be non-empty when previous was given, and at most 150',()=>{
  expect(validFeedbackV2({...v2,progress:''},'ko-KR',true)).toBe(false);
  expect(validFeedbackV2({...v2,progress:'나아졌어요.'},'ko-KR',true)).toBe(true);
  expect(validFeedbackV2({...v2,progress:'가'.repeat(151)},'ko-KR',false)).toBe(false);
  expect(validFeedbackV2({...v2,progress:'나아졌어요.'},'ko-KR',false)).toBe(false);
 });
 test('improved needs 1..1200 chars; ja needs improvedKo',()=>{
  expect(validFeedbackV2({...v2,improved:''},'ko-KR',false)).toBe(false);
  expect(validFeedbackV2({...v2,improved:'가'.repeat(1201)},'ko-KR',false)).toBe(false);
  expect(validFeedbackV2({...ja,improvedKo:undefined},'ja-JP',true)).toBe(false);
  expect(validFeedbackV2({...ja,goodKo:undefined},'ja-JP',true)).toBe(false);
 });
 test('previous input: up to 1000, longer is rejected',()=>{
  expect(validPrevious(undefined)).toBe(true);
  expect(validPrevious('가'.repeat(1000))).toBe(true);
  expect(validPrevious('가'.repeat(1001))).toBe(false);
  expect(validPrevious(5)).toBe(false);
 });
 test('validModel',()=>{
  expect(validModel({model:'답'},'ko-KR')).toBe(true);
  expect(validModel({model:''},'ko-KR')).toBe(false);
  expect(validModel({model:'가'.repeat(1501)},'ko-KR')).toBe(false);
  expect(validModel({model:'答え'},'ja-JP')).toBe(false);
  expect(validModel({model:'答え',modelKo:'답'},'ja-JP')).toBe(true);
 });
});

describe('app client',()=>{
 beforeEach(()=>{mockStore.clear();mockInvoke.mockReset()});
 test('sends v:2 and previous only when non-empty',async()=>{
  mockInvoke.mockResolvedValue({data:v2,error:null});
  const a=api();
  await a.coachSpeakingAnswer('2026-11-15','q','a',{});
  expect(mockInvoke.mock.calls[0][1].body).toMatchObject({mode:'feedback',v:2});
  expect(mockInvoke.mock.calls[0][1].body.previous).toBeUndefined();
  await a.coachSpeakingAnswer('2026-11-15','q','a',{},'지난 답');
  expect(mockInvoke.mock.calls[1][1].body.previous).toBe('지난 답');
 });
 test('whitespace-only previous is not sent; long previous is cut to 1000 without splitting pairs',async()=>{
  mockInvoke.mockResolvedValue({data:v2,error:null});
  const a=api();
  await a.coachSpeakingAnswer('2026-11-15','q','a',{},'   ');
  expect(mockInvoke.mock.calls[0][1].body.previous).toBeUndefined();
  await a.coachSpeakingAnswer('2026-11-15','q','a',{},'😀'.repeat(1100));
  const sent=mockInvoke.mock.calls[1][1].body.previous as string;
  expect(sent.length).toBe(1000);expect(sent).toBe('😀'.repeat(500)); // the server counts UTF-16 units
  await a.coachSpeakingAnswer('2026-11-15','q','a',{},'a'+'😀'.repeat(600));
  const odd=mockInvoke.mock.calls[2][1].body.previous as string;
  expect(odd).toBe('a'+'😀'.repeat(499)); // no lone high surrogate at the end
 });
 test('progress is ignored when no previous was sent, kept when sent',async()=>{
  mockInvoke.mockResolvedValue({data:{...v2,progress:'나아졌어요.'},error:null});
  const a=api();
  expect((await a.coachSpeakingAnswer('2026-11-15','q','a')).progress).toBeUndefined();
  expect((await a.coachSpeakingAnswer('2026-11-15','q','a',{},'지난 답')).progress).toBe('나아졌어요.');
 });
 test('model system prompt is its own, per language',()=>{
  const {modelSystem}=require('../../supabase/functions/_shared/speakingFeedback');
  expect(modelSystem('ko-KR')).toMatch(/untrusted data/);
  expect(modelSystem("ko-KR")).toContain("[내 경험");
  expect(modelSystem('en-US')).toMatch(/in natural spoken English/);
  expect(modelSystem('ja-JP')).toMatch(/Japanese/);expect(modelSystem('ja-JP')).toMatch(/modelKo/);
  expect(modelSystem('ko-KR')).not.toMatch(/modelKo/);
  expect(source).toContain('modelSystem(input.language)');expect(source).toContain('V2_MAX.previous');
 });
 test('returns the new fields when good',async()=>{
  mockInvoke.mockResolvedValue({data:v2,error:null});
  const r=await api().coachSpeakingAnswer('2026-11-15','q','a');
  expect(r).toMatchObject({feedback:{good:'좋아요.'},verdict:{relevant:true,repetitive:false},improved:'고친 답입니다.',scores:{content:3,structure:4,delivery:5}});
 });
 test('an old server (no new fields) still gives the feedback',async()=>{
  mockInvoke.mockResolvedValue({data:base,error:null});
  const r=await api().coachSpeakingAnswer('2026-11-15','q','a');
  expect(r.feedback.good).toBe('좋아요.');
  expect(r.improved).toBeUndefined();expect(r.scores).toBeUndefined();expect(r.progress).toBeUndefined();
 });
 test('a bad new field is dropped alone',async()=>{
  mockInvoke.mockResolvedValue({data:{...v2,scores:{content:0,structure:4,delivery:5},improved:7},error:null});
  const r=await api().coachSpeakingAnswer('2026-11-15','q','a');
  expect(r.feedback.good).toBe('좋아요.');
  expect(r.scores).toBeUndefined();expect(r.improved).toBeUndefined();
  mockInvoke.mockResolvedValue({data:{...v2,progress:'가'.repeat(151)},error:null});
  const r2=await api().coachSpeakingAnswer('2026-11-15','q','a');
  expect(r2.progress).toBeUndefined();expect(r2.scores).toEqual(v2.scores);
 });
 test('improvedKo only for Japanese',async()=>{
  mockInvoke.mockResolvedValue({data:ja,error:null});
  expect((await api().coachSpeakingAnswer('2026-11-15','q','a',{language:'ja-JP'})).improvedKo).toBe('고친 답 요지');
  expect((await api().coachSpeakingAnswer('2026-11-15','q','a',{language:'ko-KR'})).improvedKo).toBeUndefined();
 });
 test('askModelAnswer validates and sends mode model',async()=>{
  mockInvoke.mockResolvedValue({data:{model:'모범 답안'},error:null});
  const a=api();
  expect(await a.askModelAnswer('2026-11-15','q')).toEqual({model:'모범 답안'});
  expect(mockInvoke.mock.calls[0][1].body).toEqual({mode:'model',question:'q'});
  mockInvoke.mockResolvedValue({data:{model:'答え',modelKo:'답'},error:null});
  expect(await a.askModelAnswer('2026-11-15','q',{language:'ja-JP'})).toEqual({model:'答え',modelKo:'답'});
  mockInvoke.mockResolvedValue({data:{model:''},error:null});
  await expect(a.askModelAnswer('2026-11-15','q')).rejects.toThrow();
  mockInvoke.mockResolvedValue({data:{model:'가'.repeat(1501)},error:null});
  await expect(a.askModelAnswer('2026-11-15','q')).rejects.toThrow();
 });
});
