// 오늘의 영상 Task 2: minutes watched inside the app count against the balance and the carried debt, kept apart from
// consumed (capConsumedToOpenUse caps that to minutes the shield was open, which would erase in-app video minutes).
import fs from 'fs';
import path from 'path';
import {emptyData,withDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {carriedDebt,carryBreakdown} from '../lib/commitments';
import {mergePlayLog,readPlayLog} from '../lib/playLog';
import {walletRows,timeWallet} from '../lib/timeWallet';
import {walletPenaltyDetails} from '../lib/walletPenaltyDetails';
import {carryText} from '../features/routine/WalletPenaltyDetails';
jest.mock('../features/routine/ui',()=>({Copy:()=>null,CardView:()=>null}));

const day='2026-11-11',prev='2026-11-10';
const log=(consumed:Record<string,number>,videoUse:Record<string,number>={}):RoutineData=>({...emptyData(),playLog:{rows:[],coverage:[],consumed,videoUse}} as RoutineData);
const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8');

describe('carried debt',()=>{
 test('adds the day before\'s in-app video minutes to its use',()=>{
  expect(carriedDebt(log({[prev]:10},{[prev]:15}),day)).toBe(25);
  expect(carriedDebt(log({[prev]:10}),day)).toBe(10);
 });
 test('earned minutes cover video too, and the carry stays capped at 60',()=>{
  const earnedTen=withDay(log({[prev]:5},{[prev]:20}),prev,d=>({...d,paid:{...d.paid,morning:10}}));
  expect(carriedDebt(earnedTen,day)).toBe(15);
  expect(carriedDebt(log({[prev]:50},{[prev]:40}),day)).toBe(60);
 });
 test('a day with no use record is still unknown, video or not',()=>{
  expect(carriedDebt(log({},{[prev]:30}),day)).toBe(0);
  expect(carryBreakdown(log({},{[prev]:30}),day)).toBeUndefined();
 });
 test('the breakdown keeps app use and video apart and sums both',()=>{
  expect(carryBreakdown(log({[prev]:10},{[prev]:15}),day)).toMatchObject({used:10,video:15,raw:25,carried:25,capped:false});
  expect(carryBreakdown(log({[prev]:10}),day)).toMatchObject({used:10,video:0,raw:10});
 });
 test('the history card says the video minutes only when there were some',()=>{
  const withVideo=carryBreakdown(log({[prev]:10},{[prev]:15}),day)!;
  expect(carryText(withVideo,day)[0]).toBe('어제 벌점 0분 + 쓴 시간 10분 + 앱 안 영상 15분 − 모은 시간 0분 = 25분');
  expect(carryText(carryBreakdown(log({[prev]:10}),day)!,day)[0]).toBe('어제 벌점 0분 + 쓴 시간 10분 − 모은 시간 0분 = 10분');
 });
 test('the phone-vs-app comparison uses the same sum, so video minutes do not read as a mismatch',()=>{
  const r=walletPenaltyDetails(log({[prev]:10},{[prev]:15}),day,{day,penaltyMinutes:0,debtMinutes:25} as never);
  expect(r.carry?.carried).toBe(r.carriedMinutes);
 });
});

describe('carried debt from NO_USE_DEBT_SINCE',()=>{
 const day='2026-11-17',prev='2026-11-16';
 test('video past the balance carries, app use past it does not',()=>{
  expect(carriedDebt(log({[prev]:10},{[prev]:15}),day)).toBe(15);
  expect(carriedDebt(log({[prev]:10}),day)).toBe(0);
  expect(carriedDebt(log({[prev]:50},{[prev]:70}),day)).toBe(60);
  const earnedTen=withDay(log({[prev]:5},{[prev]:20}),prev,d=>({...d,paid:{...d.paid,morning:10}}));
  expect(carriedDebt(earnedTen,day)).toBe(10);
 });
 test('the history card says the use left out',()=>{
  const c=carryBreakdown(log({[prev]:10},{[prev]:15}),day)!;
  expect(c).toMatchObject({rule:'new',used:0,usedRaw:10,usedOver:10,video:15,raw:15,carried:15});
  expect(carryText(c,day)).toEqual(['어제 벌점 0분 + 쓴 시간 0분 + 앱 안 영상 15분 − 모은 시간 0분 = 15분','잔액을 넘긴 사용 10분은 다음 날로 넘기지 않아요.','벌점은 없었어요. 넘어온 시간·앱 안 영상을 모은 시간으로 다 채우지 못한 만큼이 넘어왔어요.']);
  const inside=withDay(log({[prev]:5},{[prev]:15}),prev,d=>({...d,paid:{...d.paid,morning:20}}));
  expect(carryText(carryBreakdown(inside,day)!,day).join(' ')).not.toContain('넘기지 않아요');
 });
});

describe('play log copy',()=>{
 const status=(over:object)=>({supported:true,authorized:true,enabled:true,rewardMode:true,day,supportsPlayLog:true,playLogSince:0,playLog:[],...over}) as never;
 test('copies videoUseByDay like consumedByDay and drops broken values',()=>{
  const next=mergePlayLog(emptyData(),status({consumedByDay:{[prev]:10},videoUseByDay:{[prev]:15,bad:-1,odd:1.5}}));
  expect(readPlayLog(next).videoUse).toEqual({[prev]:15});
  expect(readPlayLog(next).consumed).toEqual({[prev]:10});
 });
 test('copies the phone\'s carry into its day and the day its new rule began',()=>{
  const next=mergePlayLog(emptyData(),status({consumedByDay:{[prev]:10},debtMinutes:25,noUseDebtSince:'2026-11-16'}));
  expect(readPlayLog(next)).toMatchObject({debtIn:{[day]:25},noUseDebtSince:'2026-11-16'});
  expect(mergePlayLog(next,status({consumedByDay:{[prev]:10},debtMinutes:25,noUseDebtSince:'2026-11-16'}))).toBe(next);
  expect(readPlayLog(mergePlayLog(emptyData(),status({noUseDebtSince:''}))).noUseDebtSince).toBeUndefined();
 });
 test('a change in video minutes alone is saved',()=>{
  const first=mergePlayLog(emptyData(),status({consumedByDay:{[prev]:10}}));
  const next=mergePlayLog(first,status({consumedByDay:{[prev]:10},videoUseByDay:{[prev]:7}}));
  expect(next).not.toBe(first);expect(readPlayLog(next).videoUse).toEqual({[prev]:7});
 });
 test('saved broken video values never block loading',()=>{
  expect(readPlayLog({...emptyData(),playLog:{rows:[],coverage:[],videoUse:{[prev]:'x',a:3}}} as never).videoUse).toEqual({a:3});
 });
});

describe('today wallet',()=>{
 const today=withDay(emptyData(),day,d=>({...d,paid:{...d.paid,morning:10}})).days[day];
 test('a minus row for in-app video when the phone reports some',()=>{
  expect(walletRows(today,{videoUseMinutes:12} as never)).toEqual(expect.arrayContaining([['앱 안 영상',-12]]));
  expect(walletRows(today,{videoUseMinutes:0} as never).map(([l])=>l)).not.toContain('앱 안 영상');
  expect(walletRows(today,null).map(([l])=>l)).not.toContain('앱 안 영상');
 });
 test('video minutes taken off the balance do not read as minutes waiting for the phone',()=>{
  const w=timeWallet(today,day,{supported:true,authorized:true,enabled:true,rewardMode:true,day,grantedMinutes:0,consumedMinutes:0,morningComplete:true,videoUseMinutes:10} as never);
  expect(w.pending).toBe(0);
 });
});

describe('native bridge',()=>{
 const load=(native:unknown)=>{jest.resetModules();jest.doMock('expo',()=>({requireOptionalNativeModule:()=>native}));jest.doMock('react-native',()=>({Platform:{OS:'ios'}}));return require('../lib/screenTime') as typeof import('../lib/screenTime');};
 test('without the native module (or an older build) it returns quietly',async()=>{
  await expect(load(null).setScreenTimeVideoUse(day,5)).resolves.toBeUndefined();
  await expect(load({}).setScreenTimeVideoUse(day,5)).resolves.toBeUndefined();
 });
 test('passes day and minutes to setVideoUse',async()=>{
  const setVideoUse=jest.fn(async()=>{});
  await load({setVideoUse}).setScreenTimeVideoUse(day,7);
  expect(setVideoUse).toHaveBeenCalledWith(day,7);
 });
});

describe('Swift source',()=>{
 const state=read('modules/routine-screen-time/ios/ScreenTimeState.swift');
 test('both copies of ScreenTimeState are the same file',()=>{
  expect(read('targets/screentime/ScreenTimeState.swift')).toBe(state);
 });
 test('the balance, the 04:00 carry and the snapshot read videoUse',()=>{
  expect(state).toContain('var videoUse: Int? = nil');
  expect(state).toContain('var videoUseByDay: [String: Int]? = nil');
  expect(state).toMatch(/netGranted[\s\S]*?- \(state\.debtIn \?\? 0\) - \(state\.videoUse \?\? 0\)\)/);
  expect(state).toContain('usedForDebt + (state.videoUse ?? 0) - total');
  expect(state).toContain('state.videoUse = nil');
  expect(state).toContain('"supportsVideoUse": true');
  expect(read('modules/routine-screen-time/ios/RoutineScreenTimeModule.swift')).toContain('AsyncFunction("setVideoUse")');
 });
});
