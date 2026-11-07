// S2-09: on iOS 26 the rest end rings a real AlarmKit alarm; everywhere else the notification stays. Never both.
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
