import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {Platform} from 'react-native';

/**
 * 구글 연결 유지 알림 (11/19).
 * 구글 앱이 "테스트" 상태라 새 refresh token은 동의한 때부터 정확히 7일 뒤에 끊긴다(그 뒤 google-token-refresh가 410).
 * 새 refresh token을 저장한 순간을 기기에 적어 두고, 끊기기 하루 전에 알림 한 번 + 오늘 탭 한 줄로 다시 연결을 안내한다.
 * 화면만 열고(설정 허브) 연결은 대표님이 버튼을 눌러야 시작된다.
 */
export const GOOGLE_LINKED_AT_KEY='google.linkedAt.v1';
export const GOOGLE_LINK_REMINDER_ID='routine.google-link';
export const GOOGLE_LINK_TTL_MS=7*24*60*60*1000;
export const GOOGLE_LINK_REMIND_BEFORE_MS=24*60*60*1000;
export const GOOGLE_LINK_REMINDER_TITLE='구글 연결이 내일 끊겨요';
export const GOOGLE_LINK_REMINDER_BODY='눌러서 다시 연결해 주세요. 캘린더·영상 연결이 이어져요.';

export type GoogleLinkStatus='ok'|'soon'|'expired'|'unknown';

const valid=(linkedAt:number|null|undefined):linkedAt is number=>typeof linkedAt==='number'&&Number.isFinite(linkedAt)&&linkedAt>0;

/** 끊기는 때 = 연결한 때 + 7일, 알림 = 그 24시간 전. 모르면 null. */
export function googleLinkTimes(linkedAt:number|null|undefined):{expiresAt:number;remindAt:number}|null{
 if(!valid(linkedAt))return null;
 const expiresAt=linkedAt+GOOGLE_LINK_TTL_MS;
 return {expiresAt,remindAt:expiresAt-GOOGLE_LINK_REMIND_BEFORE_MS};
}

/** ok: 하루 넘게 남음 · soon: 24시간 안 · expired: 지남 · unknown: 기록 없음 */
export function googleLinkStatus(linkedAt:number|null|undefined,now:number):GoogleLinkStatus{
 const t=googleLinkTimes(linkedAt);
 if(!t)return 'unknown';
 const left=t.expiresAt-now;
 if(left<=0)return 'expired';
 return left<GOOGLE_LINK_REMIND_BEFORE_MS?'soon':'ok';
}

/** 연결 화면 한 줄. 남은 날은 올림(23시간 남아도 "1일 남음"). 기록이 없으면 null. */
export function googleLinkKeepLabel(linkedAt:number|null|undefined,now:number):string|null{
 const t=googleLinkTimes(linkedAt);
 if(!t)return null;
 const left=t.expiresAt-now;
 if(left<=0)return '연결 유지: 끊겼어요';
 return `연결 유지: ${Math.ceil(left/(24*60*60*1000))}일 남음`;
}

const listeners=new Set<()=>void>();
/** 기록이 바뀌면(새 연결·끊김) 화면이 다시 읽도록 알린다. */
export function onGoogleLinkChange(fn:()=>void):()=>void{listeners.add(fn);return ()=>{listeners.delete(fn);};}
const emit=()=>listeners.forEach(fn=>{try{fn();}catch{}});

export async function readGoogleLinkedAt():Promise<number|null>{
 try{
  const raw=await AsyncStorage.getItem(GOOGLE_LINKED_AT_KEY);
  const n=raw===null?NaN:Number(raw);
  return valid(n)?n:null;
 }catch{return null;}
}

async function cancelReminder(){
 if(Platform.OS==='web')return;
 await Notifications.cancelScheduledNotificationAsync(GOOGLE_LINK_REMINDER_ID).catch(()=>{});
}

/** 하루 전 알림을 다시 건다(같은 id라 이전 것은 지워짐). 대표님이 방금 연결 버튼을 누른 뒤에만 불리므로 권한을 그때 한 번 묻는다(다음 공부 예약 알림과 같은 방식). */
async function scheduleReminder(linkedAt:number,now:number){
 await cancelReminder();
 const t=googleLinkTimes(linkedAt);
 if(!t||t.remindAt<=now||Platform.OS==='web')return;
 const current=await Notifications.getPermissionsAsync();
 const granted=current.granted||(current.canAskAgain&&(await Notifications.requestPermissionsAsync()).granted);
 if(!granted)return;
 await Notifications.scheduleNotificationAsync({
  identifier:GOOGLE_LINK_REMINDER_ID,
  content:{title:GOOGLE_LINK_REMINDER_TITLE,body:GOOGLE_LINK_REMINDER_BODY,sound:true,data:{screen:'SettingsHub'}},
  trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(t.remindAt)},
 });
}

/** 새 refresh token을 저장한 직후에만 부른다. 실패해도 로그인은 막지 않는다. */
export async function recordGoogleLinked(linkedAt=Date.now()):Promise<void>{
 try{await AsyncStorage.setItem(GOOGLE_LINKED_AT_KEY,String(linkedAt));}catch{}
 emit();
 try{await scheduleReminder(linkedAt,Date.now());}catch{}
}

/** 로그아웃·연결 끊김(410/404)에서 기록과 알림을 지운다. */
export async function clearGoogleLinked():Promise<void>{
 try{await AsyncStorage.removeItem(GOOGLE_LINKED_AT_KEY);}catch{}
 emit();
 try{await cancelReminder();}catch{}
}
