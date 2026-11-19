import {focusBreakBonus,getDay,type RoutineData} from './routineModel';
import type {ScreenTimeStatus} from './screenTime';
import {timeWallet,walletRows,walletShortfall} from './timeWallet';
import {penaltyRowsOn} from './walletPenaltyDetails';
import {breakPayoutMinutes,focusBreakPayouts} from './focusBreakReward';

/**
 * 11/19 시간 보관함 B안(대표님 선택): 오늘 있었던 + / − 를 시각 순서로 보여 준다. 표시만 하고 계산·규칙은 그대로다.
 * - 시각이 저장된 것만 시각을 쓴다(벌점 3종, 휴식 때 받은 집중 단계 분). 나머지 적립은 시각이 저장되지 않아 '오늘'로 둔다.
 * - 어제에서 넘어온 부족분은 하루가 시작되는 04:00 줄이다.
 * - 앱 안 영상과 제한 앱 사용은 폰이 하루 합계만 알려 주므로 '(오늘 합계)' 한 줄씩 맨 끝에 둔다(시각을 지어내지 않는다).
 */
export type TimelineKind='plus'|'minus'|'used';
export type TimelineEvent={key:string;at?:string;name:string;minutes:number;kind:TimelineKind};

const hhmm=(at:unknown)=>{if(typeof at!=='string')return undefined;const d=new Date(at);return Number.isFinite(d.getTime())?`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`:undefined};
/** 하루는 04:00에 시작하므로 00:00~03:59는 그날의 맨 끝이다. */
const order=(at:string)=>{const [h,m]=at.split(':').map(Number);return (h*60+m-240+1440)%1440;};
const FOCUS_BREAK='집중 단계(휴식 때 받은 분)';

export function walletTimeline(data:RoutineData,dayKey:string,native:ScreenTimeStatus|null,now=Date.now()){
 const day=getDay(data,dayKey),wallet=timeWallet(day,dayKey,native,now),short=walletShortfall(wallet,native);
 const current=wallet.current;
 const timed:TimelineEvent[]=[],untimed:TimelineEvent[]=[],tail:TimelineEvent[]=[];
 // 적립: 오늘의 적립 내역과 같은 줄(합은 earned(day)). 폰 값 없이 부르면 빼기 줄은 0이라 걸러진다.
 const payouts=focusBreakPayouts(data).filter(p=>p.day===dayKey);
 const payoutsMatch=payouts.length>0&&payouts.reduce((n,p)=>n+breakPayoutMinutes(p),0)===focusBreakBonus(day)&&payouts.every(p=>!!hhmm(p.at));
 for(const [name,minutes] of walletRows(day,null)){
  if(minutes<=0)continue;
  if(name===FOCUS_BREAK&&payoutsMatch){payouts.forEach(p=>{const m=breakPayoutMinutes(p);if(m>0)timed.push({key:'break:'+p.id,at:hhmm(p.at),name:'집중 공부 단계',minutes:m,kind:'plus'})});continue;}
  untimed.push({key:'earn:'+name,name,minutes,kind:'plus'});
 }
 // 벌점: 앱에 저장된 줄(시각 있음). 폰 합계가 더 크면 남는 분은 시각 없는 한 줄로 둔다.
 const penalties=penaltyRowsOn(data,dayKey);
 penalties.forEach((p,i)=>(p.at?timed:untimed).push({key:'pen:'+p.kind+':'+p.id+':'+i,at:p.at,name:p.kind,minutes:-p.minutes,kind:'minus'}));
 const nativePenalty=current?native?.penaltyMinutes??0:0,recorded=penalties.reduce((n,p)=>n+p.minutes,0);
 if(nativePenalty>recorded)untimed.push({key:'pen:unexplained',name:'기타 벌점 (세부 기록 없음)',minutes:-(nativePenalty-recorded),kind:'minus'});
 const debt=current?native?.debtMinutes??0:0,video=current?native?.videoUseMinutes??0:0,used=current?native?.consumedMinutes??0:0;
 if(video>0)tail.push({key:'video',name:'앱 안 영상 (오늘 합계)',minutes:-video,kind:'minus'});
 if(used>0)tail.push({key:'used',name:'제한 앱 사용 (오늘 합계)',minutes:-used,kind:'used'});
 timed.sort((a,b)=>order(a.at!)-order(b.at!));
 const events=[...(debt>0?[{key:'debt',at:'04:00',name:'어제에서 넘어온 부족분',minutes:-debt,kind:'minus' as const}]:[]),...timed,...untimed,...tail];
 const received=events.filter(e=>e.kind==='plus').reduce((n,e)=>n+e.minutes,0);
 const deducted=-events.filter(e=>e.kind==='minus').reduce((n,e)=>n+e.minutes,0);
 const net=received-deducted-used;
 // 큰 숫자: 부족분이 있으면 음수, 아니면 기기 잔액. 규칙(새 보상이 부족분을 먼저 채움)은 그대로다.
 const remaining=short.minutes>0?-short.minutes:wallet.balance;
 const causes=[...new Set([...(debt>0?['넘어온 부족분']:[]),...penalties.map(p=>p.kind),...(nativePenalty>recorded?['벌점']:[]),...(video>0?['앱 안 영상']:[]),...(wallet.used>wallet.credited?['쓴 시간']:[])])];
 const why=short.minutes>0?`${causes.length?causes.join('·')+' 때문에 ':''}${short.minutes}분 모자라요. 다음에 모은 시간이 먼저 채워요.`:null;
 const gap=net-remaining;
 const note=!wallet.connected?(received>0?'제한 앱을 연결하면 모은 시간이 기기 잔액에 반영돼요.':null)
  :!current?'오늘 기기 잔액을 확인하고 있어요.'
  :gap===0?null
  :gap>0&&wallet.pending>=gap?`이 중 ${gap}분은 아직 기기에 반영되지 않았어요.`
  :`기기 계산과 ${Math.abs(gap)}분 차이가 있어요. 위의 큰 숫자가 기기 기준이에요.`;
 return {events,received,deducted,used,net,remaining,why,note,hasUntimed:untimed.some(e=>e.kind==='plus'),wallet,short};
}
/** −5분처럼 빼기 기호로 쓴다. */
export const signedMinutes=(n:number)=>n<0?`−${-n}분`:n>0?`+${n}분`:'0분';
