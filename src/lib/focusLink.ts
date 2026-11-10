import type {RoutineData} from './routineModel';
import {focusFlowStage,opensTimer} from './focusFlow';

/**
 * S2-08: the Control Center / Lock Screen "집중 시작" button (targets/widget/_shared/FocusControl.swift) opens this link.
 * The app only chooses a screen. Starting focus, the plan check and rewards stay in FocusStart, unchanged.
 * Any app or web page can open calendarapp://, so this file only ever moves between screens (focusLinkSafety.test.ts).
 */
export const FOCUS_LINK='calendarapp://focus';
/** A held link older than this is dropped, so signing in hours later does not suddenly jump screens (Felix review ③). */
export const FOCUS_LINK_MAX_AGE_MS=60000;

export type FocusLinkScreen='FocusTimer'|'BookStudy';

/** Decision #81: the desk NFC tag (BL-119) opens what the focus button opens. Exactly one name, and it is desk. */
function isDeskTag(url:string|null|undefined){
 const m=typeof url==='string'?/^calendarapp:\/\/place\/?\?([^#]*)(?:#.*)?$/i.exec(url.trim()):null;
 if(!m)return false;
 const names=m[1].split('&').filter(p=>/^name=/i.test(p));
 return names.length===1&&names[0].slice(5).toLowerCase()==='desk';
}
export function isFocusLink(url:string|null|undefined){
 return isDeskTag(url)||typeof url==='string'&&/^calendarapp:\/\/focus\/?(?:[?#].*)?$/i.test(url.trim());
}

/** The same rule as BookStudyScreen: the big timer while the flow is in study or break (awaitingChoice included), else the study screen. */
export function focusLinkTarget(data:RoutineData|undefined,url:string|null|undefined,now=Date.now()):FocusLinkScreen|null{
 if(!isFocusLink(url))return null;
 return data&&opensTimer(focusFlowStage(data,false,now))?'FocusTimer':'BookStudy';
}

type StackState={index?:number;routes:{name:string}[]}|undefined;
/** Never stack a second copy: already on top, nothing; further down, pop back to it; not there, push it (Felix review ②). */
export function focusLinkMove(state:StackState,target:FocusLinkScreen,keepTimer=false):'stay'|'popTo'|'navigate'{
 const routes=state?.routes??[],top=routes[state?.index??routes.length-1];
 // A tag is a screen link, and no screen link covers the big timer (decision #33).
 if(top?.name===target||keepTimer&&top?.name==='FocusTimer')return 'stay';
 return routes.some(r=>r.name===target)?'popTo':'navigate';
}

// A link can arrive before sign-in, loading or the navigator is ready (cold start from the button). It waits here, once.
let pending:{url:string;at:number}|null=null;
const listeners=new Set<()=>void>();

export function holdFocusLink(url:string|null|undefined,now=Date.now()){
 if(!isFocusLink(url))return false;
 pending={url:url as string,at:now};
 listeners.forEach(l=>l());
 return true;
}
export function takeFocusLink(){const held=pending;pending=null;return held?.url??null}
export function onFocusLink(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener)}}

export type FocusLinkNav={isReady?:()=>boolean;getRootState?:()=>StackState;navigate:(name:FocusLinkScreen)=>void;popTo:(name:FocusLinkScreen)=>void};
/** Opens a held link when everything is ready. 'waiting' keeps it for the next try; too old or a failed move drops it. */
export function openPendingFocusLink(state:{signedIn:boolean;ready:boolean;data?:RoutineData},nav:FocusLinkNav,now=Date.now()):'opened'|'waiting'|'none'{
 if(!pending)return 'none';
 if(now-pending.at>FOCUS_LINK_MAX_AGE_MS){takeFocusLink();return 'none'}
 if(!state.signedIn||!state.ready||nav.isReady?.()===false)return 'waiting';
 const url=takeFocusLink(),target=focusLinkTarget(state.data,url,now);
 if(!target)return 'none';
 try{
  const move=focusLinkMove(nav.getRootState?.(),target,isDeskTag(url));
  if(move==='popTo')nav.popTo(target);else if(move==='navigate')nav.navigate(target);
  return 'opened';
 }catch{return 'none'}
}
