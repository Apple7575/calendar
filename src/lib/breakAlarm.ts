import * as Notifications from 'expo-notifications';
import {requireOptionalNativeModule} from 'expo';
import {Platform} from 'react-native';
import type {BookTimer} from './bookStudy';
import {REST_ALARM_POLICY} from './restAlarm';
import {faceAttachments} from './notificationFaceAttachment';
import {inSleepWindow} from './emergencyUnlock';

export const BREAK_ALARM_ID='routine.break-end';
export const BREAK_ALARM_TITLE='쉬는 시간이 끝났어요';

/** modules/routine-alarm (S2-09). Does nothing below iOS 26; missing on web, in jest and in builds before 54. */
type NativeAlarm={
 isSupported():Promise<boolean>;
 /** 'authorized' | 'denied' | 'notDetermined' | 'unsupported'. Asks the first time. */
 requestAuthorization():Promise<string>;
 schedule(atMs:number,title:string):Promise<void>;
 cancel():Promise<void>;
};
const native=Platform.OS==='ios'?requireOptionalNativeModule<NativeAlarm>('RoutineAlarm'):null;

/** When the phone should ring: only a running rest with its end still ahead. Pausing, skipping or adjusting changes this and the alarm follows. */
export function breakAlarmAt(t:BookTimer|undefined,now=Date.now()){
 return t?.phase==='break'&&t.running&&Number.isFinite(t.endsAt)&&t.endsAt>now?t.endsAt:null;
}

/** A real alarm only with the bell on and outside the sleep lock hours (21:00-04:30), since it breaks through silent and focus modes. */
async function scheduleRealAlarm(at:number,ring:boolean){
 if(!native||!ring||inSleepWindow(at))return false;
 try{
  if(!(await native.isSupported()))return false;
  if((await native.requestAuthorization())!=='authorized')return false;
  await native.schedule(at,BREAK_ALARM_TITLE);
  return true;
 }catch{
  // A throw after the alarm was already set would leave it ringing beside the notification we fall back to.
  await native.cancel().catch(()=>{});
  return false;
 }
}

async function apply(at:number|null,ring:boolean,face?:string){
 // Clear both kinds every time, so moving from one to the other never leaves a second ring behind.
 await Notifications.cancelScheduledNotificationAsync(BREAK_ALARM_ID);
 if(native)await native.cancel().catch(()=>{});
 if(at===null)return true;
 if(await scheduleRealAlarm(at,ring))return true;
 const current=await Notifications.getPermissionsAsync();
 const granted=current.granted||(current.canAskAgain&&(await Notifications.requestPermissionsAsync()).granted);
 if(!granted)return false;
 const attachments=await faceAttachments(face,BREAK_ALARM_ID);
 await Notifications.scheduleNotificationAsync({identifier:BREAK_ALARM_ID,content:{title:BREAK_ALARM_TITLE,body:'돌아와서 다음 공부를 시작해요.',sound:ring?REST_ALARM_POLICY.sound:false,...(attachments.length?{attachments}:{})},trigger:{type:Notifications.SchedulableTriggerInputTypes.DATE,date:new Date(at)}});
 return true;
}

let queue:Promise<unknown>=Promise.resolve();
/**
 * Calls run in order, so a skip right after a rest starts cannot leave an alarm behind. Resolves false when notifications are off.
 * ring (S1-21 종 아이콘): on plays our alarm sound (iOS caps it at 30 s); off is a silent notification.
 * face (S2-12): the animal face picked for when it goes off (notificationFace, kind 'chosen'). None, no picture.
 * S2-09: on iOS 26 with alarm permission, bell on and outside 21:00-04:30, an AlarmKit alarm rings instead of the notification. Never both.
 */
export function syncBreakAlarm(at:number|null,ring=true,face?:string):Promise<boolean>{
 if(Platform.OS==='web')return Promise.resolve(false);
 const run=queue.then(()=>apply(at,ring,face));
 queue=run.catch(()=>{});
 return run;
}

let asked=false;
/**
 * S2-24 (Sophie review b): ask for AlarmKit permission when focus starts with the bell on, so the system question does not
 * appear only at the first rest end, late. Once per app run; iOS itself shows the question only while it is undecided
 * (the text is NSAlarmKitUsageDescription in app.json). It schedules, cancels and saves nothing; refused, rests keep the notification.
 * Resolves the state, 'unsupported' below iOS 26, or null when it did not ask.
 */
export function prepareBreakAlarm(ring:boolean):Promise<string|null>{
 if(asked||!native||!ring)return Promise.resolve(null);
 asked=true;
 const run=queue.then(async()=>{
  try{return (await native.isSupported())?await native.requestAuthorization():'unsupported'}
  catch{return null}
 });
 queue=run.catch(()=>{});
 return run;
}
