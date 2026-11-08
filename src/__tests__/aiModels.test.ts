// BL-42: AI 서버 함수 모델·reasoning_effort를 한 곳(supabase/functions/_shared/models.ts)에 모은 것.
// gpt-5·gpt-5-mini는 2026-12-11 API 종료(Kai 확인). 이 브랜치는 운영 값을 바꾸지 않고 모으기만 한다.
import {DEFAULT_MODELS,effortFor,MODEL_ENV,modelFor,RETIRES} from '../../supabase/functions/_shared/models';
import {PRICES} from '../../supabase/functions/_shared/aiUsage';
const fs=require('fs'),path=require('path');
const fn=(name:string)=>fs.readFileSync(path.join(__dirname,'../../supabase/functions',name,'index.ts'),'utf8') as string;
const noEnv=()=>undefined;

describe('defaults are exactly what production uses today (no behaviour change)',()=>{
 test('mini for photos, speaking, helper and light reports; gpt-5 for deep reports',()=>{
  expect(DEFAULT_MODELS).toEqual({handwriting:'gpt-5-mini',speaking:'gpt-5-mini',helper:'gpt-5-mini',reportLight:'gpt-5-mini',reportDeep:'gpt-5'});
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

describe('the four affected functions read the model from models.ts, not their own constant',()=>{
 test.each([['handwriting-study',"modelFor('handwriting'"],['speaking-coach',"modelFor('speaking'"],['ai-helper','modelFor("helper"'],['ai-report','modelFor(MODELS[type]']])('%s',(name,call)=>{
  const src=fn(name);
  expect(src).toContain(call);
  expect(src).toMatch(/effortFor\(model,\s*["'](lightest|low)["']\)/);
  expect(src).not.toMatch(/reasoning_effort:\s*["'](minimal|low)["']/);
  expect(src).not.toMatch(/model:\s*["']gpt-5/);
 });
});
