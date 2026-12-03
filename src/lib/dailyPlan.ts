import type { RoutineData,MorningStep } from './routineModel';
import { checkMorning,DEFAULT_MORNING,getDay,morningSteps,saveMorningSteps,withDay } from './routineModel';
export type GuidedTimer={slot:'morning'|'evening';stepId:string;endsAt:number;remaining:number;running:boolean;alerted?:boolean};
export function guidedSeconds(timer:GuidedTimer,now=Date.now()){return timer.running?Math.min(timer.remaining,Math.ceil((timer.endsAt-now)/1000)):timer.remaining;}
export function formatGuidedTime(seconds:number){const n=Math.abs(seconds);return `${seconds<0?'+':''}${String(Math.floor(n/60)).padStart(2,'0')}:${String(n%60).padStart(2,'0')}`;}
export const SUGGESTED_MORNING:MorningStep[]=[
 {id:'bed',title:'이불 정리',detail:'침대에서 일어나 이불을 정리해요.',minimum:true,minutes:2},
 {id:'wash',title:'씻기·양치',detail:'상쾌하게 하루를 준비해요.',minimum:true,minutes:15},
 {id:'medicine',title:'복약 확인',detail:'처방된 복용법과 시각에 맞춰 확인해요.',minimum:true,minutes:1},
 {id:'move',title:'가벼운 아침 운동',detail:'몸을 깨우는 간단한 움직임.',minimum:false,minutes:7},
 {id:'meditation',title:'명상',detail:'잠깐 호흡에 집중해요.',minimum:false,minutes:5},
 {id:'read',title:'책 읽기',detail:'정한 책을 조금씩 읽어요.',minimum:false,minutes:10},
 {id:'write',title:'아침 글쓰기',detail:'오늘 먼저 할 일과 생각을 적어요.',minimum:false,minutes:5},
 {id:'study',title:'아침 공부',detail:'전기공사기사 우선 · 60분 동안 공부해요.',minimum:false,minutes:60},
 {id:'clean',title:'가벼운 정리',detail:'나가기 전 주변을 정리해요.',minimum:false,minutes:5},
];
/**
 * W2-5 (BL-50): the step timer is one block of its minutes, so the old suggested words (25/5) were wrong. A routine saved
 * with exactly those words shows the timer it really has; anything the lead wrote is shown as written.
 */
const OLD_STUDY_DETAIL='전기공사기사 우선 · 25분 집중 / 5분 휴식.';
export const shownStepDetail=(step:MorningStep)=>step.detail===OLD_STUDY_DETAIL?`전기공사기사 우선 · ${step.minutes??60}분 동안 공부해요.`:step.detail;
export const SUGGESTED_EVENING:MorningStep[]=[
 {id:'tomorrow',title:'내일 준비',detail:'옷·가방과 첫 공부할 위치를 준비해요.',minimum:true,minutes:5},
 {id:'review',title:'하루 정리',detail:'사진과 음성·글로 오늘을 남겨요.',minimum:true,minutes:10},
 {id:'wash-night',title:'씻기·양치',detail:'잠자리에 들 준비를 해요.',minimum:true,minutes:15},
 {id:'wind-down',title:'화면 없이 쉬기',detail:'22시 취침을 준비해요.',minimum:false,minutes:20},
];
export function previousDay(key:string){const d=new Date(`${key}T12:00:00`);d.setDate(d.getDate()-1);return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;}
/** BL-17: a day with no day before it in the record (the first day of using the app). */
export const isFirstDay=(data:RoutineData,key:string)=>!Object.keys(data.days??{}).some(k=>k<key);
/**
 * BL-17 (lead's decisions 11/8, Diana W2·W3): the first day starts morning and evening at '오늘은 작게', so 110 and 50 minutes
 * do not greet a new user. Later days keep the old rule. A level the lead picked (day.guidedLevels) always wins.
 */
export function defaultGuidedLevel(data:RoutineData,key:string,slot:'morning'|'evening'):'full'|'min'{
 if(isFirstDay(data,key))return 'min';
 return slot==='morning'&&isReturnDay(data,key)?'min':'full';
}
/** The line under the routine's minutes. The morning's 07:00 is only said while it is still ahead (W2, W2-7). */
export const MORNING_READY_HOUR=7;
export function routineIntro(slot:'morning'|'evening',now=Date.now()){
 if(slot==='evening')return '잠들기 전 내일의 나를 챙겨요.';
 return new Date(now).getHours()<MORNING_READY_HOUR?'07:00까지 하루를 준비해요.':'오늘 하루를 준비해요.';
}
export function isReturnDay(data:RoutineData,key:string){const prev=data.days[previousDay(key)];return Object.keys(data.days).some(k=>k<key)&&!prev?.paid.morning;}
export function planTimeline(steps:MorningStep[],start='04:30'){
 let minute=Number(start.slice(0,2))*60+Number(start.slice(3));return steps.map(step=>{const at=minute;minute+=step.minutes??5;return {step,start:`${String(Math.floor(at/60)%24).padStart(2,'0')}:${String(at%60).padStart(2,'0')}`,end:`${String(Math.floor(minute/60)%24).padStart(2,'0')}:${String(minute%60).padStart(2,'0')}`};});
}
export function eveningSteps(data:RoutineData,key:string){return getDay(data,key).eveningPlan??data.eveningSteps??SUGGESTED_EVENING;}
export function eveningDeadline(key:string):number{
 const [year,month,day]=key.split('-').map(Number);
 return new Date(year,month-1,day,23).getTime();
}
/**
 * The evening routine is done when every step the day's level asks for is checked: all of them for '전체 목표', the minimum
 * ones for '오늘은 작게' (the routine screen's own rule). With '작게' as the first day's default, a small evening must count
 * (Grace review, BL-17). No steps at all reads as true; callers keep their own rule for that. No reward rides on it.
 */
export function eveningRequiredDone(data:RoutineData,key:string){
 const steps=eveningSteps(data,key),day=getDay(data,key),level=day.guidedLevels?.evening??defaultGuidedLevel(data,key,'evening');
 const small=level==='min'&&steps.some(s=>s.minimum);
 return steps.every((s,i)=>(small&&!s.minimum)||!!day.evening?.[i]);
}
export function refreshEveningCompletion(data:RoutineData,key:string,now=Date.now()):RoutineData{
 const doneAt=getDay(data,key).eveningDoneAt;
 const next=eveningRequiredDone(data,key)?doneAt??now:now<eveningDeadline(key)?undefined:doneAt;
 return next===doneAt?data:withDay(data,key,d=>({...d,eveningDoneAt:next}));
}
export function saveEveningSteps(data:RoutineData,steps:MorningStep[]):RoutineData{
 const valid=saveMorningSteps(data,steps);return {...data,eveningSteps:valid.morningSteps};
}
export function startGuidedStep(data:RoutineData,key:string,slot:'morning'|'evening',stepId:string,now=Date.now()):RoutineData{
 const steps=slot==='morning'?morningSteps(data,key):eveningSteps(data,key),step=steps.find(s=>s.id===stepId);
 if(!step)throw new Error('실행할 행동을 찾지 못했어요.');
 const remaining=(step.minutes??5)*60;
 return withDay(data,key,d=>({...d,...(slot==='morning'?{morningPlan:steps.map(s=>({...s}))}:{eveningPlan:steps.map(s=>({...s}))}),guidedTimer:{slot,stepId,endsAt:now+remaining*1000,remaining,running:true}}));
}
export function pauseGuidedStep(data:RoutineData,key:string,now=Date.now()):RoutineData{
 return withDay(data,key,d=>{const t=d.guidedTimer;return t?{...d,guidedTimer:{...t,running:false,remaining:guidedSeconds(t,now)}}:d;});
}
export function resumeGuidedStep(data:RoutineData,key:string,now=Date.now()):RoutineData{
 return withDay(data,key,d=>{const t=d.guidedTimer;return t?{...d,guidedTimer:{...t,running:true,endsAt:now+t.remaining*1000}}:d;});
}
export function completeGuidedStep(data:RoutineData,key:string,slot:'morning'|'evening',index:number,level:'full'|'min',now=Date.now()):RoutineData{
 if(slot==='morning')return withDay(checkMorning(data,key,level,index),key,d=>({...d,guidedTimer:undefined}));
 const steps=eveningSteps(data,key);if(!steps[index])return data;
 const next=withDay(data,key,d=>({...d,guidedLevels:{...d.guidedLevels,evening:level},eveningPlan:steps.map(s=>({...s})),evening:steps.map((_,i)=>!!d.evening?.[i]||i===index),guidedTimer:undefined}));
 return refreshEveningCompletion(next,key,now);
}

/** 실수로 마친 행동을 되돌린다. 이미 받은 보상은 그대로 두며, 다시 마쳐도 중복 지급되지 않는다. */
export function undoGuidedStep(data:RoutineData,key:string,slot:'morning'|'evening',index:number):RoutineData{
 const next=withDay(data,key,d=>{const flags=slot==='morning'?d.morning:d.evening??[];return {...d,...(slot==='morning'?{morning:flags.map((v,i)=>i===index?false:v)}:{evening:flags.map((v,i)=>i===index?false:!!v)}),guidedTimer:undefined};});
 return slot==='evening'?refreshEveningCompletion(next,key):next;
}
/** 지금 할 행동. 건너뛴 행동은 뒤로 미루고, 남은 것이 그것뿐이면 다시 돌아온다. 건너뛰어도 완료로 치지 않는다. */
export function currentGuidedIndex(required:number[],done:boolean[],skipped:string[],ids:string[]=[]):number|undefined{
 const open=required.filter(i=>!done[i]);
 return open.find(i=>!skipped.includes(ids[i]))??open[0];
}
/**
 * BL-47 (W2-2): the line under a guided step. Before starting it names the first step; on a step it names the real next
 * one. The saved checks can be shorter than the steps (empty on a fresh evening), so the mask is built over all steps.
 * null: nothing left after this step (the screen shows its own closing words).
 */
export function guidedNextLabel({steps,required,done,skipped,current,started}:{steps:{id:string;title:string}[];required:number[];done:readonly boolean[];skipped:string[];current:number|undefined;started:boolean}):string|null{
 if(current===undefined)return null;
 if(!started)return '첫 행동: '+steps[current].title;
 const ids=steps.map(s=>s.id),mask=steps.map((_,i)=>!!done[i]||i===current);
 const next=currentGuidedIndex(required,mask,skipped,ids);
 return next===undefined?null:'다음 행동: '+steps[next].title;
}
/** 이전으로 돌아갈 행동: 현재보다 앞에서 마친 가장 가까운 행동, 없으면 뒤쪽에서 마친 행동. */
export function previousGuidedIndex(required:number[],done:boolean[],current:number):number|undefined{
 const finished=required.filter(i=>done[i]);
 return [...finished].reverse().find(i=>i<current)??finished[finished.length-1];
}

export function migrateDailyPlan(data:RoutineData):RoutineData{
 if(data.morningSteps)return data;
 const days=Object.fromEntries(Object.entries(data.days).map(([key,day])=>[key,(!day.morningPlan&&(day.morning.some(Boolean)||day.paid.morning>0))?{...day,morningPlan:DEFAULT_MORNING.map(s=>({...s}))}:day]));
 return {...data,days,morningSteps:SUGGESTED_MORNING.map(s=>({...s}))};
}
