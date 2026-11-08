// BL-22: 서버 AI 함수 공통 집계(supabase/functions/_shared/aiUsage.ts)는 Deno 기능 없이 짜서 jest로 시험한다.
import {allowedUser,costMicros,kstDay,METER_TIMEOUT_MS,readUsage,startMeter,type Rpc} from '../../supabase/functions/_shared/aiUsage';

const USER='00000000-0000-4000-8000-000000000001';
const NOON_KST=Date.parse('2026-11-08T03:00:00Z');

function fakeRpc(answers:Record<string,{data?:unknown;error?:unknown}|'throw'>){
 const calls:{fn:string;args:Record<string,unknown>}[]=[];
 const rpc:Rpc=async(fn,args)=>{calls.push({fn,args});const a=answers[fn];if(a==='throw')throw new Error('network');return {data:a?.data??null,error:a?.error??null};};
 return {rpc,calls};
}

describe('kstDay',()=>{
 it('KST 자정에 날짜가 바뀐다',()=>{
  expect(kstDay(Date.parse('2026-11-07T14:59:59Z'))).toBe('2026-11-07');
  expect(kstDay(Date.parse('2026-11-07T15:00:00Z'))).toBe('2026-11-08');
 });
});

describe('readUsage',()=>{
 it('채팅 응답의 prompt/completion 토큰을 읽는다',()=>{
  expect(readUsage({usage:{prompt_tokens:1000,completion_tokens:500}})).toEqual({tokensIn:1000,tokensOut:500});
 });
 it('받아쓰기 응답의 input/output 토큰을 읽는다',()=>{
  expect(readUsage({usage:{type:'tokens',input_tokens:300,output_tokens:40}})).toEqual({tokensIn:300,tokensOut:40});
 });
 it('usage가 없거나 이상하면 0으로 본다',()=>{
  expect(readUsage({})).toEqual({tokensIn:0,tokensOut:0});
  expect(readUsage({usage:{prompt_tokens:-1,completion_tokens:'x'}})).toEqual({tokensIn:0,tokensOut:0});
  expect(readUsage(null)).toEqual({tokensIn:0,tokensOut:0});
 });
});

describe('costMicros',()=>{
 it('모델 가격표(USD/1M 토큰)로 마이크로달러를 계산한다',()=>{
  // gpt-5-mini: 입력 0.25, 출력 2.00
  expect(costMicros('gpt-5-mini',1_000_000,0)).toBe(250_000);
  expect(costMicros('gpt-5-mini',0,1_000_000)).toBe(2_000_000);
 });
 it('concept-lab 모델은 기존 usageMicros와 같은 값을 낸다',()=>{
  expect(costMicros('gpt-5.4-mini-2026-03-17',1000,500)).toBe(3000);
 });
 it('가격표에 없는 모델은 가장 비싼 값으로 잡아 적게 세지 않는다',()=>{
  // BL-42: 가장 비싼 줄이 gpt-5에서 gpt-5.6-sol로 바뀜
  expect(costMicros('gpt-unknown',1_000_000,0)).toBe(costMicros('gpt-5.6-sol',1_000_000,0));
  expect(costMicros('gpt-unknown',0,1_000_000)).toBe(costMicros('gpt-5.6-sol',0,1_000_000));
 });
 it('올림해서 정수로 저장한다',()=>{
  expect(Number.isInteger(costMicros('gpt-5-mini',3,3))).toBe(true);
  expect(costMicros('gpt-5-mini',3,3)).toBeGreaterThan(0);
 });
});

describe('allowedUser',()=>{
 it('목록이 비어 있으면 모두 통과(BL-01 설정 전)',()=>{
  expect(allowedUser(USER,undefined)).toBe(true);
  expect(allowedUser(USER,'  ')).toBe(true);
 });
 it('목록이 있으면 목록 안 계정만 통과',()=>{
  expect(allowedUser(USER,`other, ${USER}`)).toBe(true);
  expect(allowedUser(USER,'other')).toBe(false);
 });
});

describe('startMeter',()=>{
 it('허용 목록 밖 계정은 403이고 집계 함수도 부르지 않는다',async()=>{
  const {rpc,calls}=fakeRpc({});
  const m=await startMeter(rpc,USER,'speaking-coach',{allowList:'someone-else',now:NOON_KST});
  expect(m.blocked?.status).toBe(403);
  expect(calls).toHaveLength(0);
 });
 it('상한 안이면 막지 않고 KST 날짜로 한 번 센다',async()=>{
  const {rpc,calls}=fakeRpc({claim_ai_call:{data:{allowed:true,used:3,limit:100}}});
  const m=await startMeter(rpc,USER,'speaking-coach',{now:NOON_KST});
  expect(m.blocked).toBeNull();
  expect(calls).toEqual([{fn:'claim_ai_call',args:{p_user:USER,p_fn:'speaking-coach',p_day:'2026-11-08'}}]);
 });
 it('서버가 막으면(enforce 켜짐, 상한 도달) 429 daily_limit과 쉬운 안내를 준다',async()=>{
  const {rpc}=fakeRpc({claim_ai_call:{data:{allowed:false,used:100,limit:100}}});
  const m=await startMeter(rpc,USER,'speaking-coach',{now:NOON_KST});
  expect(m.blocked?.status).toBe(429);
  expect(m.blocked?.body).toMatchObject({error:'daily_limit',used:100,limit:100});
  expect(String(m.blocked?.body.message)).toContain('100');
 });
 it('집계 함수가 오류를 내도 AI 호출은 막지 않는다(표가 아직 없을 때 등)',async()=>{
  const {rpc}=fakeRpc({claim_ai_call:{error:{message:'relation "ai_usage" does not exist'}}});
  expect((await startMeter(rpc,USER,'ai-helper',{now:NOON_KST})).blocked).toBeNull();
 });
 it('집계 함수 호출이 예외를 던져도 AI 호출은 막지 않는다',async()=>{
  const {rpc}=fakeRpc({claim_ai_call:'throw'});
  expect((await startMeter(rpc,USER,'ai-helper',{now:NOON_KST})).blocked).toBeNull();
 });
 it('record는 토큰과 비용을 같은 날짜로 기록한다',async()=>{
  const {rpc,calls}=fakeRpc({claim_ai_call:{data:{allowed:true,used:1,limit:50}},record_ai_cost:{}});
  const m=await startMeter(rpc,USER,'ai-helper',{now:NOON_KST});
  await m.record('gpt-5-mini',{usage:{prompt_tokens:1000,completion_tokens:500}});
  expect(calls[1]).toEqual({fn:'record_ai_cost',args:{p_user:USER,p_fn:'ai-helper',p_day:'2026-11-08',p_in:1000,p_out:500,p_micros:costMicros('gpt-5-mini',1000,500)}});
 });
 it('record가 실패하거나 예외를 던져도 밖으로 던지지 않는다',async()=>{
  const failing=fakeRpc({claim_ai_call:{data:{allowed:true}},record_ai_cost:{error:{message:'denied'}}});
  const m1=await startMeter(failing.rpc,USER,'ai-helper',{now:NOON_KST});
  await expect(m1.record('gpt-5-mini',{usage:{prompt_tokens:1,completion_tokens:1}})).resolves.toBeUndefined();
  const throwing=fakeRpc({claim_ai_call:{data:{allowed:true}},record_ai_cost:'throw'});
  const m2=await startMeter(throwing.rpc,USER,'ai-helper',{now:NOON_KST});
  await expect(m2.add(1,1,1)).resolves.toBeUndefined();
 });
 it('add는 이미 계산한 비용(concept-lab)을 그대로 기록한다',async()=>{
  const {rpc,calls}=fakeRpc({claim_ai_call:{data:{allowed:true}},record_ai_cost:{}});
  const m=await startMeter(rpc,USER,'concept-lab',{now:NOON_KST});
  await m.add(2000,1000,6000);
  expect(calls[1].args).toMatchObject({p_fn:'concept-lab',p_in:2000,p_out:1000,p_micros:6000});
 });
});

describe('startMeter 느린 DB',()=>{
 const hanging:Rpc=()=>new Promise(()=>{});
 it('claim이 시간 안에 안 끝나면 기다리지 않고 허용한다',async()=>{
  const t=Date.now();
  const m=await startMeter(hanging,USER,'ai-helper',{now:NOON_KST,timeoutMs:30});
  expect(m.blocked).toBeNull();
  expect(Date.now()-t).toBeLessThan(1000);
 });
 it('record가 시간 안에 안 끝나도 기다리지 않는다',async()=>{
  const m=await startMeter(hanging,USER,'ai-helper',{now:NOON_KST,timeoutMs:30});
  const t=Date.now();
  await expect(m.record('gpt-5-mini',{usage:{prompt_tokens:1,completion_tokens:1}})).resolves.toBeUndefined();
  expect(Date.now()-t).toBeLessThan(1000);
 });
 it('기본 시간 제한은 2.5초다',()=>{
  expect(METER_TIMEOUT_MS).toBe(2500);
 });
});
