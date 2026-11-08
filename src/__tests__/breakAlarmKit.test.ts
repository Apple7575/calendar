// S2-09: on iOS 26 the rest end rings a real AlarmKit alarm; everywhere else the notification stays. Never both.
import {WARM_TIMEOUT} from './warmRender';

const AFTERNOON=new Date(2026,10,7,14,0).getTime();
const NIGHT=new Date(2026,10,7,22,0).getTime();
const EARLY=new Date(2026,10,8,4,0).getTime();

type Fake={isSupported:jest.Mock;requestAuthorization:jest.Mock;schedule:jest.Mock;cancel:jest.Mock};
const fakeAlarm=(over:Partial<Fake>={}):Fake=>({
 isSupported:jest.fn(async()=>true),
 requestAuthorization:jest.fn(async()=>'authorized'),
 schedule:jest.fn(async()=>{}),
 cancel:jest.fn(async()=>{}),
 ...over,
});
const notifications=()=>({
 SchedulableTriggerInputTypes:{DATE:'date'},
 getPermissionsAsync:jest.fn(async()=>({granted:true,canAskAgain:true})),
 requestPermissionsAsync:jest.fn(async()=>({granted:true})),
 scheduleNotificationAsync:jest.fn(async()=>'id'),
 cancelScheduledNotificationAsync:jest.fn(async()=>{}),
});

function load(alarm:Fake|null){
 let lib!:typeof import('../lib/breakAlarm'),N!:ReturnType<typeof notifications>;
 jest.isolateModules(()=>{
  N=notifications();
  jest.doMock('expo-notifications',()=>N);
  jest.doMock('expo',()=>({requireOptionalNativeModule:(name:string)=>name==='RoutineAlarm'?alarm:null}));
  lib=require('../lib/breakAlarm');
 });
 return {...lib,N};
}

// The file's first load of breakAlarm takes 2–3 s (S2-15). Pay it here so the first test keeps its 5 s limit.
beforeAll(()=>{load(fakeAlarm())},WARM_TIMEOUT);
afterEach(()=>{jest.dontMock('expo');jest.dontMock('expo-notifications')});

describe('iOS 26 with alarm permission',()=>{
 test('rings a real alarm at the end of the rest and schedules no notification',async()=>{
  const alarm=fakeAlarm(),{syncBreakAlarm,N}=load(alarm);
  await expect(syncBreakAlarm(AFTERNOON)).resolves.toBe(true);
  expect(alarm.schedule).toHaveBeenCalledWith(AFTERNOON,'쉬는 시간이 끝났어요');
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
  expect(N.getPermissionsAsync).not.toHaveBeenCalled();
 });
 test('every change clears both kinds first, so moving between them never rings twice',async()=>{
  const order:string[]=[],alarm=fakeAlarm({cancel:jest.fn(async()=>{order.push('alarm.cancel')}),schedule:jest.fn(async()=>{order.push('alarm.schedule')})});
  const {syncBreakAlarm,N}=load(alarm);
  N.cancelScheduledNotificationAsync.mockImplementation(async()=>{order.push('notice.cancel')});
  await syncBreakAlarm(AFTERNOON);
  await syncBreakAlarm(null);
  expect(order).toEqual(['notice.cancel','alarm.cancel','alarm.schedule','notice.cancel','alarm.cancel']);
 });
 test('leaving the rest only cancels and never asks for alarm permission',async()=>{
  const alarm=fakeAlarm(),{syncBreakAlarm}=load(alarm);
  await syncBreakAlarm(null);
  expect(alarm.cancel).toHaveBeenCalled();
  expect(alarm.requestAuthorization).not.toHaveBeenCalled();
  expect(alarm.schedule).not.toHaveBeenCalled();
 });
});

describe('falling back to the notification of build 53',()=>{
 const notified=async(alarm:Fake|null,at=AFTERNOON,ring=true)=>{
  const {syncBreakAlarm,N}=load(alarm);
  await expect(syncBreakAlarm(at,ring)).resolves.toBe(true);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  if(alarm)expect(alarm.schedule).not.toHaveBeenCalled();
  return (N.scheduleNotificationAsync.mock.calls[0] as any[])[0];
 };
 test('no module (builds before 54, web, Expo Go)',()=>notified(null));
 test('below iOS 26',()=>notified(fakeAlarm({isSupported:jest.fn(async()=>false)})));
 test('alarm permission refused',()=>notified(fakeAlarm({requestAuthorization:jest.fn(async()=>'denied')})));
 test('the alarm fails to schedule',async()=>{
  const alarm=fakeAlarm({schedule:jest.fn(async()=>{throw new Error('nope')})});
  const {syncBreakAlarm,N}=load(alarm);
  await expect(syncBreakAlarm(AFTERNOON)).resolves.toBe(true);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  // cleared once before scheduling and once more after the failure, so a half-set alarm cannot ring beside the notification
  expect(alarm.cancel).toHaveBeenCalledTimes(2);
 });
 test('the bell off stays a silent notification, never an alarm (S1-21)',async()=>{
  const alarm=fakeAlarm(),request=await notified(alarm,AFTERNOON,false);
  expect(request.content.sound).toBe(false);
  expect(alarm.requestAuthorization).not.toHaveBeenCalled();
 });
 test('a rest ending in the sleep lock hours 21:00-04:30 gets the notification',async()=>{
  for(const at of [NIGHT,EARLY]){
   const alarm=fakeAlarm(),request=await notified(alarm,at);
   expect(request.content.sound).toBe('rest_alarm.wav');
   expect(alarm.requestAuthorization).not.toHaveBeenCalled();
  }
 });
 test('a broken cancel on the alarm side does not stop the notification',async()=>{
  const alarm=fakeAlarm({cancel:jest.fn(async()=>{throw new Error('x')}),isSupported:jest.fn(async()=>false)});
  await notified(alarm);
 });
});

describe('asking for alarm permission before the first rest (S2-24)',()=>{
 test('asks once when focus starts with the bell on, and touches nothing else',async()=>{
  const alarm=fakeAlarm({requestAuthorization:jest.fn(async()=>'denied')}),{prepareBreakAlarm,N}=load(alarm);
  await expect(prepareBreakAlarm(true)).resolves.toBe('denied');
  await expect(prepareBreakAlarm(true)).resolves.toBeNull();
  expect(alarm.requestAuthorization).toHaveBeenCalledTimes(1);
  expect(alarm.schedule).not.toHaveBeenCalled();
  expect(alarm.cancel).not.toHaveBeenCalled();
  expect(N.getPermissionsAsync).not.toHaveBeenCalled();
  expect(N.scheduleNotificationAsync).not.toHaveBeenCalled();
 });
 test('the bell off never asks, and asking stays available for later',async()=>{
  const alarm=fakeAlarm(),{prepareBreakAlarm}=load(alarm);
  await expect(prepareBreakAlarm(false)).resolves.toBeNull();
  expect(alarm.requestAuthorization).not.toHaveBeenCalled();
  await expect(prepareBreakAlarm(true)).resolves.toBe('authorized');
 });
 test('below iOS 26 or without the module nothing is asked',async()=>{
  const old=fakeAlarm({isSupported:jest.fn(async()=>false)});
  await expect(load(old).prepareBreakAlarm(true)).resolves.toBe('unsupported');
  expect(old.requestAuthorization).not.toHaveBeenCalled();
  await expect(load(null).prepareBreakAlarm(true)).resolves.toBeNull();
 });
 test('a native error is quiet; the rest still falls back to the notification',async()=>{
  const alarm=fakeAlarm({requestAuthorization:jest.fn(async()=>{throw new Error('x')})}),{prepareBreakAlarm,syncBreakAlarm,N}=load(alarm);
  await expect(prepareBreakAlarm(true)).resolves.toBeNull();
  await expect(syncBreakAlarm(AFTERNOON)).resolves.toBe(true);
  expect(N.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
 });
 test('runs in the same queue as scheduling, so the two never ask at once',async()=>{
  const order:string[]=[];
  const alarm=fakeAlarm({requestAuthorization:jest.fn(async()=>{order.push('ask:start');await new Promise(r=>setTimeout(r,5));order.push('ask:end');return 'authorized'}),schedule:jest.fn(async()=>{order.push('schedule')})});
  const {prepareBreakAlarm,syncBreakAlarm}=load(alarm);
  await Promise.all([prepareBreakAlarm(true),syncBreakAlarm(AFTERNOON)]);
  expect(order).toEqual(['ask:start','ask:end','ask:start','ask:end','schedule']);
 });
});
