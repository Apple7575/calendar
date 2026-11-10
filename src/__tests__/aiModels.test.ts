// BL-42: AI 서버 함수 모델·reasoning_effort를 한 곳(supabase/functions/_shared/models.ts)에 모은 것.
// gpt-5·gpt-5-mini는 2026-12-11 API 종료(Kai 확인). 이 브랜치는 운영 값을 바꾸지 않고 모으기만 한다.
import {DEFAULT_MODELS,effortFor,MODEL_ENV,modelFor,RETIRES} from '../../supabase/functions/_shared/models';
import {PRICES} from '../../supabase/functions/_shared/aiUsage';
const fs=require('fs'),path=require('path');
const fn=(name:string)=>fs.readFileSync(path.join(__dirname,'../../supabase/functions',name,'index.ts'),'utf8') as string;
const noEnv=()=>undefined;

describe('defaults: production models, except reports moved to gpt-5.6-sol (decision #42)',()=>{
 test('mini for photos, speaking and helper (decided after the photo test); sol for both report kinds',()=>{
  expect(DEFAULT_MODELS).toEqual({handwriting:'gpt-5-mini',speaking:'gpt-5-mini',helper:'gpt-5-mini',reportLight:'gpt-5.6-sol',reportDeep:'gpt-5.6-sol',recall:'gpt-5.4-mini-2026-03-17'});
 });
 test('morning recall has its own env name, so it can change without the photo model (BL-96)',()=>{
  expect(MODEL_ENV.recall).toBe('RECALL_MODEL');
  expect(RETIRES[DEFAULT_MODELS.recall]).toBeUndefined();
  expect(modelFor('recall',k=>k==='HANDWRITING_MODEL'?'gpt-5':undefined)).toBe('gpt-5.4-mini-2026-03-17');
 });
 test('no default is a model that retires on 2026-12-11, except the mini jobs still waiting for the photo test',()=>{
  const retiring=Object.entries(DEFAULT_MODELS).filter(([,m])=>RETIRES[m]).map(([f])=>f).sort();
  expect(retiring).toEqual(['handwriting','helper','speaking']);
 });
 test('the efforts each function sent before are kept: minimal for the light jobs, low for reports',()=>{
  expect(effortFor('gpt-5-mini','lightest')).toBe('minimal');
  expect(effortFor('gpt-5-mini','low')).toBe('low');
  expect(effortFor('gpt-5','low')).toBe('low');
 });
 test('the two env names that existed before keep their names',()=>{
  expect(MODEL_ENV.handwriting).toBe('HANDWRITING_MODEL');
  expect(MODEL_ENV.speaking).toBe('SPEAKING_MODEL');
 });
});

describe('modelFor',()=>{
 test('an env value wins over the default',()=>{
  expect(modelFor('helper',k=>k==='HELPER_MODEL'?'gpt-5.4-mini-2026-03-17':undefined)).toBe('gpt-5.4-mini-2026-03-17');
  expect(modelFor('reportDeep',k=>k==='REPORT_DEEP_MODEL'?' gpt-5.6-sol ':undefined)).toBe('gpt-5.6-sol');
 });
 test('no env, an empty env or a strange value falls back to the default',()=>{
  expect(modelFor('speaking',noEnv)).toBe('gpt-5-mini');
  expect(modelFor('speaking',()=>'')).toBe('gpt-5-mini');
  expect(modelFor('speaking',()=>'https://test.invalid')).toBe('gpt-5-mini');
 });
});

describe('effortFor: models without minimal must not be sent minimal (Kai review)',()=>{
 test.each(['gpt-5.4-mini-2026-03-17','gpt-5.6-sol','gpt-5.6-terra'])('%s gets low as its lightest step',m=>{
  expect(effortFor(m,'lightest')).toBe('low');
  expect(effortFor(m,'low')).toBe('low');
 });
 test('a model we do not know gets no effort at all, so the request is not refused',()=>{
  expect(effortFor('gpt-unknown','lightest')).toBeUndefined();
  expect(JSON.parse(JSON.stringify({reasoning_effort:effortFor('gpt-unknown','low')}))).toEqual({});
 });
});

describe('prices and retirement',()=>{
 test('every model the code can pick by default or as a planned replacement has a price',()=>{
  for(const m of [...Object.values(DEFAULT_MODELS),'gpt-5.4-mini-2026-03-17','gpt-5.6-sol','gpt-5.6-terra'])expect(PRICES[m]).toBeDefined();
 });
 test('the retiring models are marked with the date',()=>{
  expect(RETIRES).toEqual({'gpt-5':'2026-12-11','gpt-5-mini':'2026-12-11'});
 });
});

// Paul 결정(11/8): 모든 AI 함수가 OpenAI에 store:false를 보낸다(일기·기록이 가는 함수, 비용 없음).
// 실제 함수 코드를 가짜 로그인·집계·DB로 돌려, OpenAI로 나가는 요청 몸통을 직접 본다(네트워크 없음).
describe('every AI request asks OpenAI not to store it (store:false)',()=>{
 const edge=require('../../scripts/ai-bench/edge.cjs');
 const env=()=>({OPENAI_API_KEY:'test-only',SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'x',SUPABASE_SERVICE_ROLE_KEY:'x'});
 const sent=async(name:string,body:object,content:string)=>{
  const bodies:any[]=[];
  const handler=edge.loadFunction(name,{env,call:async(_url:string,options:any)=>{bodies.push(JSON.parse(options.body));return new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content}}],usage:{prompt_tokens:1,completion_tokens:1}}),{status:200,headers:{'Content-Type':'application/json'}});}});
  const res=await handler(edge.post(body));
  expect(res.status).toBe(200);
  expect(bodies).toHaveLength(1);
  return bodies[0];
 };
 test('handwriting-study',async()=>{
  const b=await sent('handwriting-study',{image:'A'.repeat(200)},JSON.stringify({lines:[],languages:[],quality:'readable',message:''}));
  expect(b).toMatchObject({store:false,model:'gpt-5-mini',reasoning_effort:'minimal'});
 });
 test('speaking-coach',async()=>{
  const b=await sent('speaking-coach',{mode:'feedback',question:'질문',answer:'답'},JSON.stringify({good:'가',missed:'나',followUp:'다',relevant:true,repetitive:false}));
  expect(b).toMatchObject({store:false,model:'gpt-5-mini',reasoning_effort:'minimal'});
 });
 test('ai-helper',async()=>{
  const b=await sent('ai-helper',{task:'parse_logs',input:{text:'몸무게 62.5'}},JSON.stringify({logs:[]}));
  expect(b).toMatchObject({store:false,model:'gpt-5-mini',reasoning_effort:'minimal'});
 });
 test('ai-report (light and deep)',async()=>{
  const light=await sent('ai-report',{type:'weekly',periodKey:'2026-W45',payload:{a:1},force:true},'## 가\n## 나\n## 다');
  expect(light).toMatchObject({store:false,model:'gpt-5.6-sol',reasoning_effort:'low'});
  const deep=await sent('ai-report',{type:'monthly',periodKey:'2026-10',payload:{a:1},force:true},'## 가\n## 나\n## 다');
  expect(deep).toMatchObject({store:false,model:'gpt-5.6-sol',reasoning_effort:'low'});
 });
 test('concept-lab already sends it (source check: its handler needs a budget table to run)',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../../supabase/functions/concept-lab/handler.ts'),'utf8');
  expect(src).toMatch(/body:JSON\.stringify\(\{model:MODEL,store:false/);
 });
});

describe('the four affected functions read the model from models.ts, not their own constant',()=>{
 test.each([['handwriting-study',"modelFor('handwriting'"],['speaking-coach',"modelFor('speaking'"],['ai-helper','modelFor("helper"'],['ai-report','modelFor(MODELS[type]']])('%s',(name,call)=>{
  const src=fn(name);
  expect(src).toContain(call);
  expect(src).toMatch(/effortFor\(model,\s*["'](lightest|low)["']\)/);
  expect(src).not.toMatch(/reasoning_effort:\s*["'](minimal|low)["']/);
  expect(src).not.toMatch(/model:\s*["']gpt-5/);
 });
});
