// Idea #15: English interview follow-ups. One résumé line (never the résumé) becomes an English interview question;
// the lead answers in English, gets Korean coaching and an English follow-up, inside the same 100-a-day AI limit.
import {EN_STYLE,KO_STYLE,feedbackSchema,languageStyle,maxCompletionTokens,validFeedback} from '../../supabase/functions/_shared/speakingFeedback';
import {emptyData,routineDay} from '../lib/routineModel';
import {saveSpeakingAnswer,saveSpeakingFollowUp,settleSpeaking,speakingRecords} from '../lib/speaking';
import {SPEAKING_TOPICS,speakingCharWeight,speakingTopic} from '../lib/speakingTopics';

jest.mock('../lib/supabase',()=>({supabase:{}}));
const at=new Date(2026,10,9,9).getTime(),fine={relevant:true,repetitive:false};
const en=speakingTopic('english-interview')!;
const feedback={good:'역할을 먼저 말했어요.',missed:'숫자를 어떻게 쟀는지는 말하지 않았어요.',followUp:'How did you measure the forty percent?'};
const settled=(answer:string,followUp?:string)=>{
 let d=saveSpeakingAnswer(emptyData(),{id:'a',topicId:en.id,topicTitle:en.title,question:'q',answer,seconds:60,feedback,verdict:fine},at);
 if(followUp)d=saveSpeakingFollowUp(d,'a',followUp);
 return speakingRecords(settleSpeaking(d,'a',followUp?fine:undefined,at)).find(r=>r.id==='a')!;
};
/** n letters with no repeated runs, so only length decides. */
const letters=(n:number)=>{let x=12345;return Array.from({length:n},()=>{x=(x*1103515245+12345)%2147483648;return String.fromCharCode(97+Math.floor(x/65536)%26)}).join('')};

describe('the topic',()=>{
 test('is listed before 기타, spoken and recognised in English, and asks for one résumé line',()=>{
  expect(SPEAKING_TOPICS.map(t=>t.id).slice(-2)).toEqual(['english-interview','other']);
  expect(en).toMatchObject({title:'영어 면접 꼬리 질문',language:'en-US',askTopic:true,ask:{label:'이력서 문장 한 줄',maxLength:200}});
 });
 test('the brief makes the AI probe the line in English as a hiring interviewer, within the server brief limit',()=>{
  expect(en.aiBrief).toMatch(/in English/);
  expect(en.aiBrief).toMatch(/what the speaker did personally/);
  expect(en.aiBrief).toMatch(/where a number came from/);
  expect(en.aiBrief!.length).toBeLessThanOrEqual(600);
 });
 test('tells the lead to leave out company names and personal details, and that only the line is sent',()=>{
  expect(en.notice).toMatch(/개인정보는 빼고/);
  expect(en.notice).toMatch(/한 줄만 AI에 보내요/);
 });
});

describe('English letters count half, rounded down (a saved fraction would read back as 0)',()=>{
 test('the weight',()=>{
  expect(speakingCharWeight('english-interview')).toBe(.5);
 });
 test('an answer of 1,001 letters is credited 500, a whole number',()=>{
  const r=settled(letters(1001));
  expect(r.answerChars).toBe(1001);
  expect(r.creditedChars).toBe(500);
  expect(r.minutes).toBe(5);
 });
 test('a follow-up still counts double on top: 11 letters → 5, plus 11 × 2 × ½ = 11',()=>{
  expect(settled(letters(11),letters(11)).creditedChars).toBe(16);
 });
 test('Korean and Japanese are unchanged (whole weights)',()=>{
  expect(speakingCharWeight('executive-interview')).toBe(1);
  expect(speakingCharWeight('japanese')).toBe(2);
 });
});

describe('the server reply for en-US',()=>{
 test('Korean coaching, an English follow-up as the interviewer, judged on own role and evidence',()=>{
  expect(languageStyle('en-US')).toBe(EN_STYLE);
  expect(EN_STYLE).toMatch(/Write good and missed in polite Korean/);
  expect(EN_STYLE).toMatch(/Write followUp in English/);
  expect(EN_STYLE).toMatch(/what they did personally/);
  // Sophie review: the reply check allows 150, and two English sentences pass that easily.
  expect(EN_STYLE).toMatch(/followUp is one question of at most 120 characters/);
  expect(languageStyle('ko-KR')).toBe(KO_STYLE);
 });
 test('same five fields and the same token cap as Korean, so the app needs no new field',()=>{
  expect(feedbackSchema('en-US')).toEqual(feedbackSchema('ko-KR'));
  expect(maxCompletionTokens('en-US')).toBe(1500);
  expect(validFeedback({...feedback,...fine},'en-US')).toBe(true);
 });
});

// The real function, run with fake login, meter and OpenAI (scripts/ai-bench/edge.cjs): what actually leaves for OpenAI.
describe('what the function sends',()=>{
 const edge=require('../../scripts/ai-bench/edge.cjs');
 const env=()=>({OPENAI_API_KEY:'test-only',SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'x',SUPABASE_SERVICE_ROLE_KEY:'x'});
 const run=async(body:object,content:string)=>{
  const sent:any[]=[];
  const handler=edge.loadFunction('speaking-coach',{env,call:async(_url:string,options:any)=>{sent.push(JSON.parse(options.body));return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}],usage:{prompt_tokens:1,completion_tokens:1}}),{status:200,headers:{'Content-Type':'application/json'}});}});
  const res=await handler(edge.post(body));
  return {status:res.status,sent};
 };
 const line='Cut CI time by 40% by splitting the test suite into parallel shards and caching dependencies across runs.';
 test('a résumé line of up to 200 characters is taken as the topic, and only it and the brief are sent',async()=>{
  const {status,sent}=await run({mode:'question',topic:line,brief:en.aiBrief},JSON.stringify({question:'How did you measure the 40%?'}));
  expect(status).toBe(200);
  expect(JSON.parse(sent[0].messages[1].content)).toEqual({topic:line,brief:en.aiBrief,avoid:''});
  expect(sent[0]).toMatchObject({store:false});
 });
 test('over 200 characters is refused before any call',async()=>{
  const {status,sent}=await run({mode:'question',topic:'x'.repeat(201),brief:en.aiBrief},'{}');
  expect(status).toBe(400);
  expect(sent).toHaveLength(0);
 });
 test('feedback for en-US carries the English style and the usual schema',async()=>{
  const {status,sent}=await run({mode:'feedback',question:'How did you measure it?',answer:'I timed it before and after.',language:'en-US'},JSON.stringify({...feedback,...fine}));
  expect(status).toBe(200);
  expect(sent[0].messages[0].content).toContain(EN_STYLE);
  expect(Object.keys(sent[0].response_format.json_schema.schema.properties)).toEqual(['good','missed','followUp','relevant','repetitive']);
 });
});
