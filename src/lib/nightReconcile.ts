import AsyncStorage from '@react-native-async-storage/async-storage';
import {latestBuild} from './buildChecklist';
import {addDays} from './dateUtils';
import {dailyTimeline} from './dailyTimeline';
import {routineStreak,studiedToday} from './routineActivity';
import {earned,getDay,routineDay,type Day,type RoutineData} from './routineModel';
import {addStrange} from './strangeInbox';
import {timeWallet,walletRows} from './timeWallet';

/**
 * BL-89 (#63): 새벽 4시 뒤 앱을 처음 열 때 어제 숫자를 기록과 한 번 맞춰 본다. 안 맞으면 이상해요 목록에 숫자만 한 줄 남긴다.
 * 읽기만 해요: 돈·보상·기록은 바꾸지 않고, 오늘 탭에도 띄우지 않아요(Felix 11/9, 오탐을 2주 본 뒤 대표님께 여쭘).
 * 돈은 금액을 글로 남기지 않아요(BL-31 복사 글 규칙).
 */
export type ReconcileId='study'|'wallet'|'streak'|'money'|'tabStudy'|'tabTime';
export type ReconcileMismatch={id:ReconcileId;records:number;shown:number};
/** 지난 사고를 다시 넣어 보는 시험에서 "화면 쪽 계산"만 바꿔 끼워요. */
export type ReconcileDeps={
 timelineSeconds?:(data:RoutineData,key:string,now:Date)=>number;
 rows?:(day:Day)=>readonly (readonly [string,number])[];
 completedDays?:(data:RoutineData,key:string)=>readonly string[];
 /** BL-104: 오늘 탭이 실제로 부르는 값. 친구 말풍선·아이콘은 studiedToday, 시간 숫자는 timeWallet을 읽어요. */
 studied?:(data:RoutineData,key:string)=>boolean;
 tabEarned?:(day:Day,key:string)=>number;
};

const LAST_KEY='strange.reconcile.v1';
const minutes=(seconds:number)=>Math.round(seconds/60);
const sum=(values:readonly number[])=>values.reduce((n,v)=>n+v,0);

const timelineStudySeconds=(data:RoutineData,key:string,now:Date)=>sum(dailyTimeline(data,key,null,now.getTime()).items.flatMap(i=>i.kind==='study'?[i.seconds]:[]));

function moneyMismatch(data:RoutineData,key:string):ReconcileMismatch|null{
 const wallet=data.money,day=wallet?.days[key];
 if(!wallet||!day)return null;
 const prefix=`${wallet.id}:event`;
 let paid=0,ledger=0;
 for(const [source,row] of Object.entries(day.sources)){
  paid+=sum(row.amounts.slice(0,row.basis));
  ledger+=sum(wallet.entries.filter(e=>e.day===key&&e.source===source&&e.id.startsWith(prefix)).map(e=>e.amount));
 }
 return paid===ledger?null:{id:'money',records:paid,shown:ledger};
}

/** 어제(key) 숫자 맞춰 보기. 맞으면 빈 배열. */
export function reconcileDay(data:RoutineData,key:string,now:Date,deps:ReconcileDeps={}):ReconcileMismatch[]{
 const found:ReconcileMismatch[]=[],day=getDay(data,key);
 const recorded=sum((data.bookSessions??[]).filter(s=>s&&s.seconds>0&&routineDay(new Date(s.completedAt))===key).map(s=>s.seconds));
 const study={records:minutes(recorded),shown:minutes((deps.timelineSeconds??timelineStudySeconds)(data,key,now))};
 if(study.records!==study.shown)found.push({id:'study',...study});
 const listed=sum((deps.rows?deps.rows(day):walletRows(day,null)).map(r=>r[1]).filter(n=>n>0)),total=earned(day);
 if(listed!==total)found.push({id:'wallet',records:total,shown:listed});
 const completed=(deps.completedDays??((d,k)=>routineStreak(d,k).completedDays))(data,key);
 // wordRewards가 있는 날은 단어 보상(10장마다)과 연속 실천(복습 최소량)의 기준이 달라서 넣지 않아요(Felix 11/9: 지금 규칙 유지).
 const rewarded=day.paid.morning>0||day.paid.gym>0||(!day.wordRewards&&day.paid.words>0);
 if(rewarded&&!completed.includes(key))found.push({id:'streak',records:1,shown:0});
 // BL-104: 공부 기록이 있는데 오늘 탭이 "안 했다"고 보면 말풍선이 거짓말을 해요(반대쪽은 타이머·손글씨 때문에 정상일 수 있어 보지 않아요).
 if(recorded>0&&!(deps.studied??studiedToday)(data,key))found.push({id:'tabStudy',records:1,shown:0});
 const tab=(deps.tabEarned??((d,k)=>timeWallet(d,k,null).localEarned))(day,key);
 if(tab!==total)found.push({id:'tabTime',records:total,shown:tab});
 const money=moneyMismatch(data,key);
 if(money)found.push(money);
 return found;
}

const LINE:Record<ReconcileId,(m:ReconcileMismatch)=>string>={
 study:m=>`공부 기록 ${m.records}분, 화면 ${m.shown}분`,
 wallet:m=>`시간 보관함 합계 ${m.records}분, 목록 ${m.shown}분`,
 streak:()=>'보상 받은 날인데 연속 실천에 안 셈',
 money:()=>'돈 장부와 그날 보상 합이 다름',
 tabStudy:()=>'오늘 탭은 공부 안 한 걸로 봄',
 tabTime:m=>`오늘 탭 ${m.shown}분, 모은 ${m.records}분`,
};
const lines=(found:ReconcileMismatch[])=>found.map(m=>LINE[m.id](m));
export const reconcileNote=(key:string,found:ReconcileMismatch[])=>`${key.slice(5)} 숫자 안 맞음: ${lines(found).join(' · ')}`;

/** BL-104: 이상해요 목록 맨 위 한 줄용. 시각과 오류 횟수만 담고, 어긋남 내용은 담지 않아요. */
export type ReconcileStatus={at:number|null;errors:number};
const STATUS_KEY='strange.reconcile.status.v1';
export async function loadReconcileStatus():Promise<ReconcileStatus>{
 try{
  const raw=JSON.parse(await AsyncStorage.getItem(STATUS_KEY)??'null');
  return {at:Number.isFinite(raw?.at)?raw.at:null,errors:Number.isInteger(raw?.errors)&&raw.errors>0?raw.errors:0};
 }catch{return {at:null,errors:0};}
}
const saveStatus=async(patch:Partial<ReconcileStatus>)=>{try{await AsyncStorage.setItem(STATUS_KEY,JSON.stringify({...await loadReconcileStatus(),...patch}));}catch{/* 한 줄 표시용이라 저장 실패는 무시 */}};
const clock=(at:number,now:Date)=>{
 const d=new Date(at),day=(x:Date)=>`${x.getFullYear()}-${x.getMonth()}-${x.getDate()}`,y=new Date(now);y.setDate(y.getDate()-1);
 const hm=`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
 return day(d)===day(now)?`오늘 ${hm}`:day(d)===day(y)?`어제 ${hm}`:`${d.getMonth()+1}월 ${d.getDate()}일 ${hm}`;
};
export const reconcileStatusLine=(s:ReconcileStatus,now=new Date())=>`숫자 맞춰 보기: ${s.at===null?'아직 검사 전이에요':`마지막 검사 ${clock(s.at,now)}`} · 오류 ${s.errors}번`;

/**
 * 오늘 처음 열 때 한 번만. 오류가 나도 앱을 멈추지 않고, 표시를 남기지 않아 다음에 다시 봐요.
 * 어긋남을 남겼으면 true.
 */
export async function runNightReconcile(data:RoutineData,now=new Date(),deps:ReconcileDeps={}):Promise<boolean>{
 try{
  const key=addDays(routineDay(now),-1);
  if(await AsyncStorage.getItem(LAST_KEY)===key)return false;
  const found=reconcileDay(data,key,now,deps);
  if(found.length)await addStrange({id:`reconcile:${key}`,at:now.getTime(),where:'reconcile',screen:'숫자 맞춰 보기',note:reconcileNote(key,found),report:[`[숫자 맞춰 보기] ${key}`,`빌드 ${latestBuild()}`,...lines(found)].join('\n'),state:'local'});
  await AsyncStorage.setItem(LAST_KEY,key);
  await saveStatus({at:now.getTime()});
  return found.length>0;
 }catch{await saveStatus({errors:(await loadReconcileStatus()).errors+1});return false;}
}
