import type {RoutineData} from './routineModel';

/**
 * S2-08: the Control Center / Lock Screen "집중 시작" button (targets/widget/_shared/FocusControl.swift) opens this link.
 * The app only chooses a screen. Starting focus, the plan check and rewards stay in FocusStart, unchanged.
 */
export const FOCUS_LINK='calendarapp://focus';

export function isFocusLink(url:string|null|undefined){
 return typeof url==='string'&&/^calendarapp:\/\/focus\/?(?:[?#].*)?$/i.test(url.trim());
}

/** During focus the big timer; resting, idle or no timer the study screen that holds FocusStart. Not our link, nowhere. */
export function focusLinkTarget(data:Pick<RoutineData,'bookTimer'>|undefined,url:string|null|undefined):'FocusTimer'|'BookStudy'|null{
 if(!isFocusLink(url))return null;
 return data?.bookTimer?.phase==='focus'?'FocusTimer':'BookStudy';
}

// A link can arrive before sign-in, loading or the navigator is ready (cold start from the button). It waits here, once.
let pending:string|null=null;
const listeners=new Set<()=>void>();

export function holdFocusLink(url:string|null|undefined){
 if(!isFocusLink(url))return false;
 pending=url as string;
 listeners.forEach(l=>l());
 return true;
}
export function takeFocusLink(){const url=pending;pending=null;return url}
export function onFocusLink(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener)}}

type Nav={isReady?:()=>boolean;navigate:(name:string)=>void};
/** Opens a held link when everything is ready. 'waiting' keeps it for the next try; a failed navigate drops it. */
export function openPendingFocusLink(state:{signedIn:boolean;ready:boolean;data?:Pick<RoutineData,'bookTimer'>},nav:Nav):'opened'|'waiting'|'none'{
 if(!pending)return 'none';
 if(!state.signedIn||!state.ready||nav.isReady?.()===false)return 'waiting';
 const target=focusLinkTarget(state.data,takeFocusLink());
 if(!target)return 'none';
 try{nav.navigate(target);return 'opened'}catch{return 'none'}
}
