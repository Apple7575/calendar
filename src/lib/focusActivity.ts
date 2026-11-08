import {requireOptionalNativeModule} from 'expo';
import {Platform} from 'react-native';
import type {BookTimer} from './bookStudy';

/**
 * BL-34 (lead's decision #41): the focus or rest countdown as a Live Activity card on the Lock Screen.
 * This file only says what the card shows; modules/routine-live-activity draws nothing and counts nothing itself
 * (the system counts down from endsAt). Rewards, locks, alarms and the timer stay as they are. A card that fails
 * just does not appear: focus never depends on it.
 */
export type FocusActivity={subject:string;phase:'focus'|'break';running:boolean;endsAt:number;remaining:number;targetMinutes:number|null};

/** The card for this timer, or null to take it away (no timer, idle, or choosing what comes next). */
export function focusActivityState(t:BookTimer|undefined):FocusActivity|null{
 if(!t||t.awaitingChoice||(t.phase!=='focus'&&t.phase!=='break'))return null;
 if(!Number.isFinite(t.endsAt)||!t.subject?.trim())return null;
 const remaining=Math.max(0,Math.round(Number.isFinite(t.remaining)?t.remaining:0));
 const target=t.phase==='focus'&&typeof t.targetSeconds==='number'&&t.targetSeconds>0?Math.round(t.targetSeconds/60):null;
 return {subject:t.subject.trim().slice(0,40),phase:t.phase,running:!!t.running,endsAt:Math.round(t.endsAt),remaining,targetMinutes:target||null};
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
