// BL-22 (결정 #19): 설정 탭 "AI 사용·비용" 칸. 숫자는 서버(ai_usage 표)가 센 것을 읽기만 한다.
// 비용은 API 정가 환산이고 실제 청구액이 아니다. 환율과 알림선은 "제안" 값이다.
import type {SupabaseClient} from '@supabase/supabase-js';

export type UsageRow={day:string;fn:string;calls:number;tokens_in:number;tokens_out:number;cost_micros:number};
export type LimitRow={fn:string;daily:number;enforce:boolean};
export type FeatureUsage={fn:string;label:string;today:number;limit:number|null;enforce:boolean;warn:boolean};
export type AiUsageSummary={features:FeatureUsage[];monthKrw:number;monthWarn:boolean;warnings:string[]};

export const KRW_PER_USD=1500;      // 추정(운영비 챌린지와 같은 가정)
export const MONTHLY_ALERT_KRW=10000; // 제안: 이번 달 알림선
export const ALERT_RATIO=.8;

const FEATURES:[string,string][]=[['speaking-coach','말하기 AI'],['handwriting-study','필기 사진 인식'],['handwriting-recall','아침 회상 AI'],['transcribe','받아쓰기'],['ai-helper','AI 도우미'],['ai-report','AI 리포트'],['concept-lab','개념 학습 AI']];

export const kstDayKey=(ms=Date.now())=>new Date(ms+9*3600e3).toISOString().slice(0,10);
export const monthStartKey=(day:string)=>day.slice(0,8)+'01';
const num=(v:unknown)=>typeof v==='number'&&Number.isFinite(v)?v:Number(v)||0;

export function summarizeAiUsage(rows:UsageRow[],limits:LimitRow[],today:string):AiUsageSummary|null{
 if(!rows.length)return null;
 const month=monthStartKey(today);
 const features=FEATURES.map(([fn,label])=>{
  const lim=limits.find(l=>l.fn===fn),used=rows.filter(r=>r.fn===fn&&r.day===today).reduce((n,r)=>n+num(r.calls),0);
  const limit=lim?lim.daily:null;
  return {fn,label,today:used,limit,enforce:!!lim?.enforce,warn:limit!==null&&used>=limit*ALERT_RATIO};
 });
 const micros=rows.filter(r=>r.day>=month&&r.day<=today).reduce((n,r)=>n+num(r.cost_micros),0);
 const monthKrw=Math.round(micros/1e6*KRW_PER_USD),monthWarn=monthKrw>=MONTHLY_ALERT_KRW*ALERT_RATIO;
 const warnings=[...(monthWarn?[`이번 달 AI 비용 약 ${monthKrw.toLocaleString('ko-KR')}원`]:[]),...features.filter(f=>f.warn).map(f=>`${f.label} 오늘 ${f.today}/${f.limit}회`)];
 return {features,monthKrw,monthWarn,warnings};
}

export function alertToSend(summary:AiUsageSummary|null,lastAlertDay:string|null,today:string):string|null{
 if(!summary||!summary.warnings.length||lastAlertDay===today)return null;
 return summary.warnings.join(' · ')+' — 상한의 80%를 넘었어요.';
}

export type AiUsageLoad={summary:AiUsageSummary|null;failed:boolean};
/** 표가 아직 없을 때(배포 전)는 실패가 아니다. PostgREST 'PGRST205', Postgres '42P01'. */
const tableMissing=(e:unknown)=>{const c=(e as {code?:unknown}|null)?.code;return c==='PGRST205'||c==='42P01';};

/** 배포 뒤 확인 3-1(Ada): "집계 0줄"과 "읽기 실패"를 구분한다. 실패해도 AI 기능에는 영향이 없다. */
export async function loadAiUsageState(db:Pick<SupabaseClient,'from'>,now=Date.now()):Promise<AiUsageLoad>{
 try{
  const today=kstDayKey(now);
  const [usage,lim]=await Promise.all([
   db.from('ai_usage').select('day,fn,calls,tokens_in,tokens_out,cost_micros').gte('day',monthStartKey(today)),
   db.from('ai_limits').select('fn,daily,enforce'),
  ]);
  if(usage.error)return {summary:null,failed:!tableMissing(usage.error)};
  if(!Array.isArray(usage.data))return {summary:null,failed:true};
  return {summary:summarizeAiUsage(usage.data as UsageRow[],!lim.error&&Array.isArray(lim.data)?lim.data as LimitRow[]:[],today),failed:false};
 }catch{return {summary:null,failed:true};}
}

export async function loadAiUsage(db:Pick<SupabaseClient,'from'>,now=Date.now()):Promise<AiUsageSummary|null>{
 return (await loadAiUsageState(db,now)).summary;
}
