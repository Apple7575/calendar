import {requireOptionalNativeModule} from 'expo';
import {Platform} from 'react-native';
import type {RoutineData} from './routineModel';
import {bookDisplaySeconds} from './bookTimerTime';
import {focusClockLag,focusRampStatus,focusRoundProgress,focusRunCredit} from './focusRamp';
import {focusJourney} from './focusJourney';

/**
 * BL-34 (lead's decision #41): the focus or rest countdown as a Live Activity card on the Lock Screen.
 * This file only says what the card shows; modules/routine-live-activity draws nothing and counts nothing itself
 * (the system counts down from endsAt). Rewards, locks, alarms and the timer stay as they are. A card that fails
 * just does not appear: focus never depends on it.
 */
/**
 * remaining: seconds the app clock shows while paused, below 0 once past the goal (the app shows +m:ss then).
 * 0 while running: the card counts from endsAt then, and a figure that changes every second would make the gate send
 * on every render.
 */
export type FocusActivity={subject:string;phase:'focus'|'break';running:boolean;endsAt:number;remaining:number;goal:string|null};

/**
 * The goal words the big timer shows for staged focus (#34), without its m:ss: "다음 N분까지" or "25분 달성".
 * Same inputs as FocusTimerScreen (roundAt, journey), so the lead sees the same number on the Lock Screen and in the app.
 */
export function focusGoalLabel(data:RoutineData,now=Date.now()):string|null{
 const t=data.bookTimer,ramp=focusRampStatus(data,now);
 if(t?.phase!=='focus'||t.rewardMode!=='output'||!ramp.required||ramp.needsPlan)return null;
 const round=focusRoundProgress(data,Math.max(0,focusRunCredit(data,now)-focusClockLag(data,now)),now);
 const next=focusJourney(round.studied,round.required).next;
 return next===null?'25분 달성':'다음 '+next/60+'분까지';
}

/**
 * The card for this timer, or null to take it away (no timer, idle, or choosing what comes next).
 * Focus after a rest in stages 1-4 runs late by focusClockLag (#35 A), like the app clock and its end cue, so the card
 * reaches 0:00 at the same moment the rest button opens. The lag and the goal words can change with time alone (a new
 * stage); the gate sends again whenever the app comes to the front, which is enough for a card the system counts down.
 */
export function focusActivityState(data:RoutineData,now=Date.now()):FocusActivity|null{
 const t=data.bookTimer;
 if(!t||t.awaitingChoice||(t.phase!=='focus'&&t.phase!=='break'))return null;
 if(!Number.isFinite(t.endsAt)||!t.subject?.trim())return null;
 const lag=t.phase==='focus'?focusClockLag(data,now):0,shown=t.running?0:bookDisplaySeconds(t,now)+lag;
 return {subject:t.subject.trim().slice(0,40),phase:t.phase,running:!!t.running,endsAt:Math.round(t.endsAt+lag*1000),
  remaining:Number.isFinite(shown)?Math.round(shown):0,goal:t.phase==='focus'?focusGoalLabel(data,now):null};
}
/** What goes to the module. Same card, same text, so the gate only calls when something changed. */
export const focusActivityPayload=(state:FocusActivity|null)=>state?JSON.stringify(state):null;

type NativeLiveActivity={isSupported():Promise<boolean>;sync(payload:string|null):Promise<void>};
const native=Platform.OS==='ios'?requireOptionalNativeModule<NativeLiveActivity>('RoutineLiveActivity'):null;

let queue:Promise<unknown>=Promise.resolve();
/** In order, so a pause right after a start never ends up behind it. Never throws. */
export function syncFocusActivity(payload:string|null,module:NativeLiveActivity|null=native):Promise<void>{
 if(!module)return Promise.resolve();
 const run=queue.then(()=>module.sync(payload)).catch(()=>{});
 queue=run;
 return run;
}
