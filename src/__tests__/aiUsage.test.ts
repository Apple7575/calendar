// BL-22 (결정 #19): 설정 탭 "AI 사용·비용" 칸의 계산과 불러오기.
import {ALERT_RATIO,alertToSend,loadAiUsage,loadAiUsageState,MONTHLY_ALERT_KRW,monthStartKey,summarizeAiUsage,kstDayKey,type LimitRow,type UsageRow} from '../lib/aiUsage';

const TODAY='2026-11-08';
const limits:LimitRow[]=[{fn:'speaking-coach',daily:100,enforce:false},{fn:'handwriting-study',daily:30,enforce:false},{fn:'transcribe',daily:30,enforce:false},{fn:'ai-helper',daily:50,enforce:false},{fn:'ai-report',daily:10,enforce:false},{fn:'concept-lab',daily:20,enforce:false},{fn:'google-token-refresh',daily:500,enforce:false}];
const row=(day:string,fn:string,calls:number,cost_micros=0):UsageRow=>({day,fn,calls,tokens_in:0,tokens_out:0,cost_micros});

describe('날짜',()=>{
 it('KST 자정에 날짜가 바뀌고, 이번 달 첫날을 구한다',()=>{
  expect(kstDayKey(Date.parse('2026-10-31T15:00:00Z'))).toBe('2026-11-01');
  expect(kstDayKey(Date.parse('2026-10-31T14:59:00Z'))).toBe('2026-10-31');
  expect(monthStartKey('2026-11-08')).toBe('2026-11-01');
 });
});

describe('summarizeAiUsage',()=>{
 it('기록이 하나도 없으면 null(화면에는 "아직 집계 없음")',()=>{
  expect(summarizeAiUsage([],limits,TODAY)).toBeNull();
 });
 it('기능별 오늘 횟수/상한을 보여 주고, 구글 연결(횟수만)은 빼고, 다른 날은 오늘 횟수에 넣지 않는다',()=>{
  const s=summarizeAiUsage([row(TODAY,'speaking-coach',12),row('2026-11-07','speaking-coach',90),row(TODAY,'google-token-refresh',4)],limits,TODAY)!;
  expect(s.features.map(f=>f.fn)).toEqual(['speaking-coach','handwriting-study','handwriting-recall','transcribe','ai-helper','ai-report','concept-lab']);
  expect(s.features[0]).toMatchObject({label:'말하기 AI',today:12,limit:100,warn:false});
 });
 it('이번 달 비용을 원으로 더한다(지난달은 빼고, 1달러=1,500원 가정)',()=>{
  const s=summarizeAiUsage([row(TODAY,'ai-report',1,2_000_000),row('2026-11-01','ai-helper',1,1_000_000),row('2026-10-31','ai-helper',1,9_000_000)],limits,TODAY)!;
  expect(s.monthKrw).toBe(4500);
 });
 it('상한의 80%부터 경고한다(79%는 아님)',()=>{
  expect(ALERT_RATIO).toBe(.8);
  const s=summarizeAiUsage([row(TODAY,'speaking-coach',80),row(TODAY,'handwriting-study',23)],limits,TODAY)!;
  expect(s.features.find(f=>f.fn==='speaking-coach')!.warn).toBe(true);
  expect(s.features.find(f=>f.fn==='handwriting-study')!.warn).toBe(false);
  expect(s.warnings).toEqual(['말하기 AI 오늘 80/100회']);
 });
 it('이번 달 비용이 알림선의 80%를 넘으면 경고한다',()=>{
  const micros=Math.ceil(MONTHLY_ALERT_KRW*.8/1500*1e6);
  const s=summarizeAiUsage([row(TODAY,'ai-report',1,micros)],limits,TODAY)!;
  expect(s.monthWarn).toBe(true);
  expect(s.warnings[0]).toContain('이번 달');
 });
 it('상한 줄이 없는 기능도 횟수는 보이고 경고하지 않는다',()=>{
  const s=summarizeAiUsage([row(TODAY,'transcribe',99)],[],TODAY)!;
  expect(s.features.find(f=>f.fn==='transcribe')).toMatchObject({today:99,limit:null,warn:false});
 });
});

describe('alertToSend',()=>{
 const warned=summarizeAiUsage([row(TODAY,'speaking-coach',90)],limits,TODAY);
 it('경고가 있고 오늘 아직 안 보냈으면 알림 글을 준다',()=>{
  expect(alertToSend(warned,'2026-11-07',TODAY)).toContain('말하기 AI');
 });
 it('하루에 한 번만 보낸다',()=>{
  expect(alertToSend(warned,TODAY,TODAY)).toBeNull();
 });
 it('경고가 없거나 집계가 없으면 보내지 않는다',()=>{
  expect(alertToSend(summarizeAiUsage([row(TODAY,'speaking-coach',1)],limits,TODAY),null,TODAY)).toBeNull();
  expect(alertToSend(null,null,TODAY)).toBeNull();
 });
});

describe('loadAiUsage',()=>{
 const NOW=Date.parse('2026-11-08T03:00:00Z');
 function fakeDb(usage:{data:unknown;error:unknown},lim:{data:unknown;error:unknown}){
  const asked:{table:string;gte?:[string,string]}[]=[];
  const db={from:(table:string)=>{const q:any={select:()=>q,gte:(col:string,val:string)=>{asked[asked.length-1].gte=[col,val];return q;},then:(ok:any,bad:any)=>Promise.resolve(table==='ai_usage'?usage:lim).then(ok,bad)};asked.push({table});return q;}};
  return {db,asked};
 }
 it('이번 달 줄만 읽고 요약한다',async()=>{
  const {db,asked}=fakeDb({data:[row(TODAY,'ai-helper',2,1_000_000)],error:null},{data:limits,error:null});
  const s=await loadAiUsage(db as any,NOW);
  expect(s?.monthKrw).toBe(1500);
  expect(asked.find(a=>a.table==='ai_usage')?.gte).toEqual(['day','2026-11-01']);
 });
 it('표가 아직 없거나(배포 전) 오류가 나면 null — 화면은 "아직 집계 없음"',async()=>{
  const {db}=fakeDb({data:null,error:{message:'relation "public.ai_usage" does not exist'}},{data:null,error:{message:'x'}});
  await expect(loadAiUsage(db as any,NOW)).resolves.toBeNull();
 });
 it('상한 표만 실패하면 상한 없이 횟수와 비용은 보여 준다',async()=>{
  const {db}=fakeDb({data:[row(TODAY,'ai-helper',2)],error:null},{data:null,error:{message:'x'}});
  const s=await loadAiUsage(db as any,NOW);
  expect(s?.features.find(f=>f.fn==='ai-helper')).toMatchObject({today:2,limit:null});
 });
 it('불러오기가 예외를 던져도 null',async()=>{
  const db={from:()=>{throw new Error('offline');}};
  await expect(loadAiUsage(db as any,NOW)).resolves.toBeNull();
 });
});

describe('loadAiUsageState (배포 뒤 확인 3-1: 줄 0개와 읽기 실패를 구분)',()=>{
 const NOW=Date.parse('2026-11-08T03:00:00Z');
 const db=(usage:{data:unknown;error:unknown})=>({from:(table:string)=>{const q:any={select:()=>q,gte:()=>q,then:(ok:any,bad:any)=>Promise.resolve(table==='ai_usage'?usage:{data:[],error:null}).then(ok,bad)};return q;}});
 it('줄이 0개면 실패가 아니다',async()=>{
  await expect(loadAiUsageState(db({data:[],error:null}) as any,NOW)).resolves.toEqual({summary:null,failed:false});
 });
 it('표가 아직 없으면(배포 전) 실패가 아니다 — PGRST205·42P01',async()=>{
  for(const error of [{code:'PGRST205',message:"Could not find the table 'public.ai_usage' in the schema cache"},{code:'42P01',message:'relation "public.ai_usage" does not exist'}])
   await expect(loadAiUsageState(db({data:null,error}) as any,NOW)).resolves.toEqual({summary:null,failed:false});
 });
 it('그 밖의 오류나 예외는 실패',async()=>{
  await expect(loadAiUsageState(db({data:null,error:{code:'PGRST301',message:'JWT expired'}}) as any,NOW)).resolves.toEqual({summary:null,failed:true});
  await expect(loadAiUsageState({from:()=>{throw new Error('offline');}} as any,NOW)).resolves.toEqual({summary:null,failed:true});
 });
 it('줄이 있으면 요약',async()=>{
  const r=await loadAiUsageState(db({data:[row(TODAY,'ai-helper',2)],error:null}) as any,NOW);
  expect(r.failed).toBe(false);
  expect(r.summary?.features.find(f=>f.fn==='ai-helper')?.today).toBe(2);
 });
});
