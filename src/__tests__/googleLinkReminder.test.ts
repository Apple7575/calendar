// 11/19: 구글 앱이 테스트 상태라 refresh token이 동의 7일 뒤 끊긴다. 새 토큰을 저장한 때를 적고, 하루 전에 알린다.
import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import {
 GOOGLE_LINKED_AT_KEY,GOOGLE_LINK_REMINDER_ID,GOOGLE_LINK_REMINDER_BODY,GOOGLE_LINK_REMINDER_TITLE,
 clearGoogleLinked,googleLinkKeepLabel,googleLinkStatus,googleLinkTimes,onGoogleLinkChange,readGoogleLinkedAt,recordGoogleLinked,
} from '../lib/googleLinkReminder';
import {notificationScreen} from '../lib/notificationRoute';

jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-notifications',()=>({
 SchedulableTriggerInputTypes:{DATE:'date'},
 getPermissionsAsync:jest.fn(async()=>({granted:true,canAskAgain:true})),
 requestPermissionsAsync:jest.fn(async()=>({granted:true})),
 scheduleNotificationAsync:jest.fn(async()=>'id'),
 cancelScheduledNotificationAsync:jest.fn(async()=>{}),
}));
const mockUpsert=jest.fn();
const mockInvoke=jest.fn();
jest.mock('../lib/supabase',()=>({supabase:{
 auth:{getUser:jest.fn(async()=>({data:{user:{id:'u1'}}}))},
 from:()=>({upsert:(...a:unknown[])=>mockUpsert(...a)}),
 functions:{invoke:(...a:unknown[])=>mockInvoke(...a)},
}}));
const N=Notifications as jest.Mocked<typeof Notifications>;
const H=60*60*1000,D=24*H,T0=Date.UTC(2026,10,19,0,0);

beforeEach(async()=>{jest.clearAllMocks();await AsyncStorage.clear();});

describe('pure helper',()=>{
 test('expires 7 days after linking, reminds 24h before',()=>{
  expect(googleLinkTimes(T0)).toEqual({expiresAt:T0+7*D,remindAt:T0+6*D});
  expect(googleLinkTimes(null)).toBeNull();
  expect(googleLinkTimes(NaN)).toBeNull();
 });
 test('status: ok → soon (<24h) → expired; unknown without a record',()=>{
  expect(googleLinkStatus(null,T0)).toBe('unknown');
  expect(googleLinkStatus(undefined,T0)).toBe('unknown');
  expect(googleLinkStatus(T0,T0)).toBe('ok');
  expect(googleLinkStatus(T0,T0+6*D)).toBe('ok');
  expect(googleLinkStatus(T0,T0+6*D+1)).toBe('soon');
  expect(googleLinkStatus(T0,T0+7*D-1)).toBe('soon');
  expect(googleLinkStatus(T0,T0+7*D)).toBe('expired');
  expect(googleLinkStatus(T0,T0+30*D)).toBe('expired');
 });
 test('connection screen line: days left rounded up, or disconnected',()=>{
  expect(googleLinkKeepLabel(T0,T0)).toBe('연결 유지: 7일 남음');
  expect(googleLinkKeepLabel(T0,T0+6*D+H)).toBe('연결 유지: 1일 남음');
  expect(googleLinkKeepLabel(T0,T0+7*D)).toBe('연결 유지: 끊겼어요');
  expect(googleLinkKeepLabel(null,T0)).toBeNull();
 });
});

describe('record / clear',()=>{
 test('a new link stores the time and schedules one reminder at expiry − 24h that opens the reconnect screen',async()=>{
  const now=Date.now(),changed=jest.fn(),off=onGoogleLinkChange(changed);
  await recordGoogleLinked(now);
  off();
  expect(await AsyncStorage.getItem(GOOGLE_LINKED_AT_KEY)).toBe(String(now));
  expect(await readGoogleLinkedAt()).toBe(now);
  expect(changed).toHaveBeenCalled();
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(GOOGLE_LINK_REMINDER_ID);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  const call=N.scheduleNotificationAsync.mock.calls[0][0] as any;
  expect(call.identifier).toBe(GOOGLE_LINK_REMINDER_ID);
  expect(call.content.title).toBe('구글 연결이 내일 끊겨요');
  expect(call.content.title).toBe(GOOGLE_LINK_REMINDER_TITLE);
  expect(call.content.body).toBe('눌러서 다시 연결해 주세요. 캘린더·영상 연결이 이어져요.');
  expect(call.content.body).toBe(GOOGLE_LINK_REMINDER_BODY);
  expect(call.trigger.date).toEqual(new Date(now+6*D));
  expect(notificationScreen(call.content.data)).toBe('SettingsHub');
 });
 test('cancel comes before the new schedule (relinking replaces the old reminder)',async()=>{
  await recordGoogleLinked(Date.now());
  const cancelOrder=N.cancelScheduledNotificationAsync.mock.invocationCallOrder[0];
  const scheduleOrder=N.scheduleNotificationAsync.mock.invocationCallOrder[0];
  expect(cancelOrder).toBeLessThan(scheduleOrder);
 });
 test('notifications turned off: keeps the record, no reminder, never asks again when it cannot',async()=>{
  N.getPermissionsAsync.mockResolvedValueOnce({granted:false,canAskAgain:false} as any);
  await recordGoogleLinked(Date.now());
  expect(await readGoogleLinkedAt()).not.toBeNull();
  expect(N.requestPermissionsAsync).not.toHaveBeenCalled();
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
 });
 test('a reminder time already past is not scheduled',async()=>{
  await recordGoogleLinked(Date.now()-6*D-H);
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
 });
 test('clear removes the record and cancels the reminder',async()=>{
  await recordGoogleLinked(Date.now());
  jest.clearAllMocks();
  await clearGoogleLinked();
  expect(await readGoogleLinkedAt()).toBeNull();
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(GOOGLE_LINK_REMINDER_ID);
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
 });
});

describe('googleTokens wiring',()=>{
 const {saveRefreshToken,getAccessToken,clearTokenCache,GoogleNotLinkedError}=require('../lib/googleTokens');
 test('a refresh token saved on the server starts the 7-day clock',async()=>{
  mockUpsert.mockResolvedValue({error:null});
  await saveRefreshToken('r1');
  expect(await readGoogleLinkedAt()).not.toBeNull();
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
 });
 test('a failed save does not start the clock',async()=>{
  const warn=jest.spyOn(console,'warn').mockImplementation(()=>{});
  mockUpsert.mockResolvedValue({error:{message:'nope'}});
  await saveRefreshToken('r1');
  warn.mockRestore();
  expect(await readGoogleLinkedAt()).toBeNull();
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
 });
 test('410 (token expired) clears the record and its reminder, then shows the usual reconnect path',async()=>{
  await recordGoogleLinked(Date.now());
  clearTokenCache();
  mockInvoke.mockResolvedValue({data:null,error:{context:{status:410}}});
  await expect(getAccessToken()).rejects.toBeInstanceOf(GoogleNotLinkedError);
  expect(await readGoogleLinkedAt()).toBeNull();
  expect(N.cancelScheduledNotificationAsync).toHaveBeenCalledWith(GOOGLE_LINK_REMINDER_ID);
 });
});
