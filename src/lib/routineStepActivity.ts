import {requireOptionalNativeModule} from 'expo';
import {Platform} from 'react-native';
import {defaultGuidedLevel,eveningSteps} from './dailyPlan';
import {focusActivityState} from './focusActivity';
import {getDay,morningSteps,type RoutineData} from './routineModel';

/**
 * BL-97 (#59, Diana's A, 11/9): the running routine step as a Lock Screen card, the same layout as the focus card (BL-34).
 * Reads day.guidedTimer only and changes nothing. The system counts from endsAt, so nothing runs in the background.
 * There is only ever one card on the Lock Screen: while the focus card is up this one is taken away, and it comes back
 * after focus ends. A card that fails just does not appear.
 *
 * remaining: 0 while running (the card counts from endsAt, and a figure that changes every second would resend on every
 * render), the seconds the app clock shows while paused (below 0 once past the step's time).
 */
export type RoutineStepActivity={slot:'morning'|'evening';step:string;next:string|null;running:boolean;endsAt:number;remaining:number};

/** BL-45 switch on (Felix 11/9): step names such as "복약 확인" stay off the Lock Screen, in the next-step line too. */
export const HIDDEN_STEP='루틴 단계';
/** Health steps never show their name on the Lock Screen, switch or not (Sophie, Felix 11/9). The app's own screens still do. */
const ALWAYS_HIDDEN_STEPS:ReadonlySet<string>=new Set(['medicine']);
export function routineStepActivityState(data:RoutineData,dayKey:string,opts:{hideSubject?:boolean}={}):RoutineStepActivity|null{
 const day=getDay(data,dayKey),t=day.guidedTimer;
 if(!t||!Number.isFinite(t.endsAt))return null;
 const steps=t.slot==='morning'?morningSteps(data,dayKey):eveningSteps(data,dayKey),done=(t.slot==='morning'?day.morning:day.evening)??[];
 const index=steps.findIndex(s=>s.id===t.stepId),step=steps[index];
 if(!step||done[index]||!step.title.trim())return null;
 const level=day.guidedLevels?.[t.slot]??defaultGuidedLevel(data,dayKey,t.slot);
 const open=steps.map((s,i)=>i).filter(i=>(level==='full'||steps[i].minimum)&&!done[i]&&i!==index);
 // The screen keeps skipped steps in memory only. An open step before this one was skipped, and skipped steps come last.
 const next=open.find(i=>i>index)??open[0];
 const name=(s:{id:string;title:string})=>opts.hideSubject||ALWAYS_HIDDEN_STEPS.has(s.id)?HIDDEN_STEP:s.title.trim();
 return {slot:t.slot,step:name(step),next:next===undefined?null:name(steps[next]),running:!!t.running,endsAt:Math.round(t.endsAt),remaining:t.running?0:Math.round(t.remaining)};
}

/** What the gate sends: the step card, or nothing while the focus card is up (Diana 11/9: always one card). */
export function routineStepCard(data:RoutineData,dayKey:string,now=Date.now(),opts:{hideSubject?:boolean}={}){
 return focusActivityState(data,now)?null:routineStepActivityState(data,dayKey,opts);
}
export const routineStepActivityPayload=(state:RoutineStepActivity|null)=>state?JSON.stringify(state):null;

/** The card's second line. TS mirror of routineStepLine in targets/widget/RoutineStepActivityWidget.swift. */
export function routineStepLine(state:Pick<RoutineStepActivity,'next'|'running'>,stale:boolean):string{
 const next=state.next===null?null:'다음: '+state.next;
 if(!state.running)return '일시정지 · '+(next??'마지막 단계');
 if(stale)return '시간 지남 · 마쳤으면 앱에서';
 return next??'마지막 단계 · 다음 없음';
}

type NativeRoutineStep={syncRoutineStep(payload:string|null):Promise<void>};
const native=Platform.OS==='ios'?requireOptionalNativeModule<NativeRoutineStep>('RoutineLiveActivity'):null;

let queue:Promise<unknown>=Promise.resolve();
/** In order, so a pause right after a start never ends up behind it. Never throws. */
export function syncRoutineStepActivity(payload:string|null,module:NativeRoutineStep|null=native):Promise<void>{
 if(!module)return Promise.resolve();
 const run=queue.then(()=>module.syncRoutineStep(payload)).catch(()=>{});
 queue=run;
 return run;
}
