// BL-22 (결정 #19): AI 서버 함수 공통 집계. Deno 기능을 쓰지 않아 jest(src/__tests__/aiUsageServer.test.ts)로 시험한다.
// 규칙: 집계가 실패해도 AI 호출은 막지 않는다. 막는 경우는 둘뿐이다.
//   1) ALLOWED_USER_IDS가 설정돼 있고 그 밖의 계정(BL-01)  2) ai_limits.enforce=true이고 오늘 상한에 닿음
// DB가 느려도 기다리지 않는다: 집계 호출은 METER_TIMEOUT_MS에 끊고 허용한다(Ian 리뷰 A).
// 비용은 API 정가 환산값(USD 백만분의 1)이다. 실제 청구액이 아니다.

export type Rpc=(fn:string,args:Record<string,unknown>)=>PromiseLike<{data:unknown;error:unknown}>;
export type Blocked={status:number;body:Record<string,unknown>&{error:string;message:string}};
export type Meter={blocked:Blocked|null;record(model:string,responseBody:unknown):Promise<void>;add(tokensIn:number,tokensOut:number,micros:number):Promise<void>};

// USD / 1M 토큰, Standard 가격. 출처: developers.openai.com/api/docs/pricing (2026-11-08 Kai 확인, 페이지에 갱신일 표시 없음).
// 캐시 입력 할인은 세지 않는다(조금 많게 잡힘). 환경변수로 바꾼 모델처럼 표에 없는 모델은 MAX_PRICE로 잡는다. 값이 바뀌면 여기만 고친다.
export const PRICES:Record<string,{in:number;out:number}>={
 'gpt-5':{in:1.25,out:10},
 'gpt-5-mini':{in:.25,out:2},
 'gpt-5.4-mini-2026-03-17':{in:.75,out:4.5},
 'gpt-4o-mini-transcribe':{in:1.25,out:5},
 // BL-42: gpt-5·gpt-5-mini 종료(2026-12-11) 공식 대체. 2026-11-08 Kai 확인(deprecations·모델 페이지, Standard)
 'gpt-5.6-sol':{in:4,out:20},
 'gpt-5.6-terra':{in:2,out:12},
};
const MAX_PRICE={in:Math.max(...Object.values(PRICES).map(p=>p.in)),out:Math.max(...Object.values(PRICES).map(p=>p.out))};

const LABEL:Record<string,string>={'speaking-coach':'말하기 AI','handwriting-study':'필기 사진 인식','transcribe':'받아쓰기','ai-helper':'AI 도우미','ai-report':'AI 리포트','concept-lab':'개념 학습 AI','google-token-refresh':'구글 연결','ko-news':'오늘 뉴스 만들기'};

export const METER_TIMEOUT_MS=2500;
const within=<T>(p:PromiseLike<T>,ms:number):Promise<T>=>new Promise((ok,bad)=>{const id=setTimeout(()=>bad(new Error('meter_timeout')),ms);Promise.resolve(p).then(v=>{clearTimeout(id);ok(v);},e=>{clearTimeout(id);bad(e);});});

export const kstDay=(ms=Date.now())=>new Date(ms+9*3600e3).toISOString().slice(0,10);

const count=(v:unknown)=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0?v:0;
export function readUsage(body:unknown):{tokensIn:number;tokensOut:number}{
 const u=(body as {usage?:Record<string,unknown>}|null)?.usage;
 if(!u||typeof u!=='object')return {tokensIn:0,tokensOut:0};
 return {tokensIn:count(u.prompt_tokens??u.input_tokens),tokensOut:count(u.completion_tokens??u.output_tokens)};
}

export function costMicros(model:string,tokensIn:number,tokensOut:number):number{
 const p=PRICES[model]??MAX_PRICE; // 모르는 모델은 가장 비싼 값으로 잡는다(적게 세지 않게)
 return Math.ceil(tokensIn*p.in+tokensOut*p.out);
}

export function allowedUser(userId:string,allowList:string|undefined):boolean{
 const ids=(allowList??'').split(',').map(s=>s.trim()).filter(Boolean);
 return ids.length===0||ids.includes(userId);
}

/** hardLimit: ai_limits 표와 상관없이 이 함수 안에서 지키는 하루 상한(예: 한국어 라디오 뉴스 10회). 집계가 실패하면 막지 않는다. */
export async function startMeter(rpc:Rpc,userId:string,fn:string,opts:{allowList?:string;now?:number;timeoutMs?:number;hardLimit?:number}={}):Promise<Meter>{
 const day=kstDay(opts.now),ms=opts.timeoutMs??METER_TIMEOUT_MS;
 const add=async(tokensIn:number,tokensOut:number,micros:number)=>{
  try{await within(rpc('record_ai_cost',{p_user:userId,p_fn:fn,p_day:day,p_in:tokensIn,p_out:tokensOut,p_micros:micros}),ms);}catch{/* 기록 실패는 무시 */}
 };
 const meter=(blocked:Blocked|null):Meter=>({blocked,add,record:(model,body)=>{const u=readUsage(body);return add(u.tokensIn,u.tokensOut,costMicros(model,u.tokensIn,u.tokensOut));}});
 if(!allowedUser(userId,opts.allowList))return meter({status:403,body:{error:'not_allowed',message:'이 계정은 AI 기능을 쓸 수 없어요.'}});
 try{
  const {data,error}=await within(rpc('claim_ai_call',{p_user:userId,p_fn:fn,p_day:day}),ms);
  const r=data as {allowed?:boolean;used?:number;limit?:number}|null;
  if(!error&&r&&r.allowed===false)return meter({status:429,body:{error:'daily_limit',message:`오늘 ${LABEL[fn]??'AI'} ${r.limit}회를 모두 썼어요. 내일 다시 할 수 있어요.`,used:r.used,limit:r.limit}});
  if(!error&&r&&opts.hardLimit&&typeof r.used==='number'&&r.used>opts.hardLimit)return meter({status:429,body:{error:'daily_limit',message:`오늘 ${LABEL[fn]??'AI'} ${opts.hardLimit}회를 모두 썼어요. 내일 다시 할 수 있어요.`,used:r.used-1,limit:opts.hardLimit}});
 }catch{/* 집계 실패는 막지 않는다 */}
 return meter(null);
}
