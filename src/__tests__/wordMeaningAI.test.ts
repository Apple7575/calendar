// 긴 라디오 단어 뜻 추천: 앱 쪽 함수(src/lib/wordMeaningAI.ts)와 서버 작업(ai-helper word_meaning).
jest.mock('../lib/aiHelper',()=>({invokeHelper:jest.fn()}));
import {normalizeWordMeaning,suggestWordMeaning} from '../lib/wordMeaningAI';

describe('suggestWordMeaning (app)',()=>{
 test('sends the trimmed word, the clipped sentence and the sentence translation to word_meaning',async()=>{
  const invoke=jest.fn(async()=>({meaning:' 묻다 ',reading:'たずねよう',dictionaryForm:'尋ねる',note:''})) as any;
  const r=await suggestWordMeaning({word:' 尋ねよう ',sentence:'あ'.repeat(500),sentenceKo:'물어보자'},{invoke});
  expect(invoke).toHaveBeenCalledWith('word_meaning',{word:'尋ねよう',sentence:'あ'.repeat(400),sentenceKo:'물어보자'});
  expect(r).toEqual({meaning:'묻다',reading:'たずねよう',dictionaryForm:'尋ねる'});
 });
 test('empty or too-long words are not sent',async()=>{
  const invoke=jest.fn() as any;
  expect(await suggestWordMeaning({word:'  ',sentence:'文'},{invoke})).toBeNull();
  expect(await suggestWordMeaning({word:'あ'.repeat(41),sentence:'文'},{invoke})).toBeNull();
  expect(invoke).not.toHaveBeenCalled();
 });
 test('a slow server times out and a failing one throws (the sheet catches both)',async()=>{
  await expect(suggestWordMeaning({word:'約束',sentence:'約束'},{timeoutMs:20,invoke:(()=>new Promise(()=>{})) as any})).rejects.toThrow();
  await expect(suggestWordMeaning({word:'約束',sentence:'約束'},{invoke:(async()=>{throw new Error('not deployed')}) as any})).rejects.toThrow('not deployed');
 });
 test('strange answers are cleaned: no meaning means null, katakana or latin readings are dropped, meaning max 40',()=>{
  expect(normalizeWordMeaning(null)).toBeNull();
  expect(normalizeWordMeaning('잊다')).toBeNull();
  expect(normalizeWordMeaning({meaning:'  '})).toBeNull();
  expect(normalizeWordMeaning({meaning:'가'.repeat(60),reading:'ワスレ'})).toEqual({meaning:'가'.repeat(40)});
  expect(normalizeWordMeaning({meaning:'잊다',reading:'wasure',dictionaryForm:'忘れ'},'忘れ')).toEqual({meaning:'잊다'});
 });
});

describe('ai-helper word_meaning (server, run with fake login and fake OpenAI)',()=>{
 const edge=require('../../scripts/ai-bench/edge.cjs');
 const env=()=>({OPENAI_API_KEY:'test-only',SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'x',SUPABASE_SERVICE_ROLE_KEY:'x'});
 const run=async(input:object,content:string)=>{
  const bodies:any[]=[];
  const handler=edge.loadFunction('ai-helper',{env,call:async(_url:string,options:any)=>{bodies.push(JSON.parse(options.body));return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}],usage:{prompt_tokens:1,completion_tokens:1}}),{status:200,headers:{'Content-Type':'application/json'}});}});
  const res=await handler(edge.post({task:'word_meaning',input}));
  return {status:res.status as number,body:await res.json(),bodies};
 };
 test('strict JSON schema, lightest effort, clipped inputs and a cleaned result',async()=>{
  const {status,body,bodies}=await run({word:' 尋ねよう ',sentence:'道を尋ねようと思った。'+'あ'.repeat(500),sentenceKo:'길을 물어보려고 했다.'},
   JSON.stringify({meaning:'묻다, 여쭙다'+'다'.repeat(50),reading:'タズネヨウ',dictionaryForm:'尋ねる',note:''}));
  expect(status).toBe(200);
  expect(bodies).toHaveLength(1);
  const sent=bodies[0];
  expect(sent).toMatchObject({store:false,model:'gpt-5-mini',reasoning_effort:'minimal'});
  expect(sent.response_format.type).toBe('json_schema');
  expect(sent.response_format.json_schema).toMatchObject({name:'word_meaning',strict:true});
  expect(sent.response_format.json_schema.schema.required).toEqual(['meaning','reading','dictionaryForm','note']);
  const user=sent.messages[1].content as string;
  expect(user).toContain('단어: 尋ねよう\n');expect(user).toContain('길을 물어보려고 했다.');
  expect(user.split('\n')[1].length).toBeLessThanOrEqual('문장: '.length+400);
  expect(Object.keys(body.result).sort()).toEqual(['dictionaryForm','meaning']);
  expect(body.result.meaning.length).toBe(40);expect(body.result.dictionaryForm).toBe('尋ねる');
 });
 test('hiragana reading and note are kept; sentenceKo is optional',async()=>{
  const {status,body,bodies}=await run({word:'約束',sentence:'明日の約束を忘れました。'},JSON.stringify({meaning:'약속',reading:'やくそく',dictionaryForm:'',note:'명사'}));
  expect(status).toBe(200);expect(body.result).toEqual({meaning:'약속',reading:'やくそく',note:'명사'});
  expect(bodies[0].messages[1].content).not.toContain('번역');
 });
 test.each([[{word:'',sentence:'文'}],[{word:'あ'.repeat(41),sentence:'文'}],[{word:'約束',sentence:'  '}]])('bad input %j is refused before calling OpenAI',async input=>{
  const {status,bodies}=await run(input,'{}');
  expect(status).toBe(400);expect(bodies).toHaveLength(0);
 });
 test('an empty meaning from the model is an error, not an empty fill',async()=>{
  const {status}=await run({word:'約束',sentence:'約束'},JSON.stringify({meaning:' ',reading:'',dictionaryForm:'',note:''}));
  expect(status).toBe(502);
 });
});
