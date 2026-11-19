import {isWashStep,washLine,washUsedToday,washWindowMinutes,WASH_MAX_MINUTES} from '../lib/washWindow';

function loadBridge(native:unknown,platform='ios'){
 jest.resetModules();
 jest.doMock('expo',()=>({requireOptionalNativeModule:()=>native}));
 jest.doMock('react-native',()=>({Platform:{OS:platform}}));
 return require('../lib/screenTime') as typeof import('../lib/screenTime');
}

describe('씻기 중 유튜브 · pure rules',()=>{
 test('only the evening wash step counts: the suggested id, or an own step titled 씻기/샤워/목욕',()=>{
  expect(isWashStep('evening',{id:'wash-night',title:'아무 이름'})).toBe(true);
  expect(isWashStep('evening',{id:'my-1',title:'샤워하기'})).toBe(true);
  expect(isWashStep('evening',{id:'my-2',title:'씻고 양치'})).toBe(true);
  expect(isWashStep('evening',{id:'review',title:'하루 정리'})).toBe(false);
  expect(isWashStep('morning',{id:'wash',title:'씻기·양치'})).toBe(false);
  expect(isWashStep('evening',null)).toBe(false);
 });
 test('the window is the timer minutes left, rounded up, never above 20',()=>{
  expect(WASH_MAX_MINUTES).toBe(20);
  expect(washWindowMinutes(15*60)).toBe(15);
  expect(washWindowMinutes(14*60+1)).toBe(15);
  expect(washWindowMinutes(30*60)).toBe(20);
  expect(washWindowMinutes(20)).toBe(1);
  expect(washWindowMinutes(0)).toBe(0);
  expect(washWindowMinutes(-30)).toBe(0);
  expect(washWindowMinutes(NaN)).toBe(0);
 });
 test('once per routine day: used only counts for the same day key',()=>{
  expect(washUsedToday({day:'2026-11-19',washUsedToday:true},'2026-11-19')).toBe(true);
  expect(washUsedToday({day:'2026-11-18',washUsedToday:true},'2026-11-19')).toBe(false);
  expect(washUsedToday({day:'2026-11-19',washUsedToday:false},'2026-11-19')).toBe(false);
  expect(washUsedToday(null,'2026-11-19')).toBe(false);
 });
 test('the line says how long it is open and that nothing is taken, or why it did not open',()=>{
  const now=1_000_000;
  expect(washLine({ok:true,until:now+15*60000},now)).toBe('유튜브가 15분 열려 있어요 · 시간은 차감되지 않아요');
  expect(washLine({ok:true,until:now+30000},now)).toBe('유튜브가 1분 열려 있어요 · 시간은 차감되지 않아요');
  expect(washLine({ok:true,until:now-1},now)).toBe('씻는 시간이 끝나 유튜브를 다시 잠갔어요');
  expect(washLine({ok:false,reason:'used'},now)).toContain('오늘 이미 썼어요');
  expect(washLine({ok:false,reason:'focus'},now)).toContain('공부 중이에요');
  expect(washLine({ok:false,reason:'notConfigured'},now)).toContain('허용할 앱을 먼저 골라 주세요');
 });
});

describe('씻기 중 유튜브 · native bridge',()=>{
 test('no native module (web, old build): a quiet unsupported answer, never a throw',async()=>{
  const bridge=loadBridge(null,'web');
  expect(bridge.hasWashWindow()).toBe(false);
  await expect(bridge.startWashWindow(15)).resolves.toEqual({ok:false,reason:'unsupported'});
  await expect(bridge.endWashWindow()).resolves.toBeUndefined();
  await expect(bridge.selectWashApps()).rejects.toThrow('새 아이폰 빌드');
 });
 test('an older iOS build without the functions is unsupported too',async()=>{
  const bridge=loadBridge({getStatus:jest.fn()});
  await expect(bridge.startWashWindow(15)).resolves.toEqual({ok:false,reason:'unsupported'});
 });
 test('passes the minutes and maps the phone answers',async()=>{
  const start=jest.fn().mockResolvedValueOnce({ok:true,until:123}).mockResolvedValueOnce({ok:false,reason:'used'}).mockResolvedValueOnce({ok:false,reason:'weird'}).mockRejectedValueOnce(new Error('x'));
  const end=jest.fn(async()=>{}),pick=jest.fn(async()=>{});
  const bridge=loadBridge({startWashWindow:start,endWashWindow:end,selectWashApps:pick});
  expect(bridge.hasWashWindow()).toBe(true);
  await expect(bridge.startWashWindow(15)).resolves.toEqual({ok:true,until:123});
  expect(start).toHaveBeenCalledWith(15);
  await expect(bridge.startWashWindow(15)).resolves.toEqual({ok:false,reason:'used'});
  await expect(bridge.startWashWindow(15)).resolves.toEqual({ok:false,reason:'failed'});
  await expect(bridge.startWashWindow(15)).resolves.toEqual({ok:false,reason:'failed'});
  await bridge.endWashWindow();expect(end).toHaveBeenCalledTimes(1);
  await bridge.selectWashApps();expect(pick).toHaveBeenCalledTimes(1);
 });
});
