// 11/8 urgent (lead's rule): use of the restricted apps that the app did not open (permission off, shield not in force)
// is not taken from the balance. Swift cannot compile on Windows, so this mirrors the arithmetic of
// ScreenTimeState.swift capConsumedToOpenUse / repairDebtFromClosedApps and checks the Swift source keeps that order.
import fs from 'fs';
import path from 'path';

const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8');
const swift=read('modules/routine-screen-time/ios/ScreenTimeState.swift');

type Row={s:number;e?:number;emergency?:boolean};
type S={consumed:number;base:number;playLog:Row[];playLogSince:number;debtIn?:number;consumedByDay:Record<string,number>;repaired?:boolean};
const H=3600,DAY0=1_000_000; // DAY0 = 04:00 of "today"
// Mirrors openMinutes: minutes the app had the apps open since 04:00, rounded up, +1; 0 if none; null if the log is short.
function openMinutes(s:S,start:number,now:number){
 if(s.playLogSince>start)return null;
 const end=Math.min(now,start+24*H);
 const sec=s.playLog.reduce((n,r)=>r.emergency?n:n+Math.max(0,Math.min(r.e??end,end)-Math.max(r.s,start)),0);
 return sec>0?Math.ceil(sec/60)+1:0;
}
function cap(s:S,start:number,now:number){
 const open=openMinutes(s,start,now);
 if(s.consumed<=0||open===null||s.consumed<=open)return;
 const excess=s.consumed-open;s.consumed=open;s.base-=excess;
}
// Mirrors RoutineActivityMonitor: a usage event is the running total of the session, then the update caps it.
function event(s:S,minutes:number,start:number,now:number){s.consumed=Math.max(s.consumed,s.base+minutes);cap(s,start,now)}
function repair(s:S,start:number,now:number){
 if(s.repaired)return;s.repaired=true;
 const used=s.consumedByDay.yesterday,open=openMinutes(s,start-24*H,now);
 if(!s.debtIn||used===undefined||open===null||used<=open)return;
 const excess=used-open;s.debtIn=Math.max(0,s.debtIn-excess);s.consumedByDay.yesterday=open;
}
const fresh=(over:Partial<S>={}):S=>({consumed:0,base:0,playLog:[],playLogSince:DAY0-48*H,consumedByDay:{},...over});

describe('today: use the app did not open is not charged',()=>{
 test('the case of 11/8: 26 minutes counted while the permission was off, never opened by the app → 0',()=>{
  const s=fresh();
  for(let m=1;m<=26;m++)event(s,m,DAY0,DAY0+8*H);
  expect(s.consumed).toBe(0);
 });
 test('real reward use still counts, and a later burst outside it does not',()=>{
  const s=fresh({playLog:[{s:DAY0+9*H,e:DAY0+9*H+10*60}]});
  for(let m=1;m<=10;m++)event(s,m,DAY0,DAY0+9*H+10*60);
  expect(s.consumed).toBe(10);
  for(let m=11;m<=30;m++)event(s,m,DAY0,DAY0+12*H); // apps used later with the shield not in force
  expect(s.consumed).toBe(11); // 10 minutes open, rounded up, +1 to spare
 });
 test('after a cap the next event carries on from the capped figure instead of jumping back',()=>{
  const s=fresh();
  for(let m=1;m<=26;m++)event(s,m,DAY0,DAY0+8*H);
  s.playLog.push({s:DAY0+12*H}); // reward use turned on, still open
  event(s,27,DAY0,DAY0+12*H+60);event(s,28,DAY0,DAY0+12*H+120);
  expect(s.consumed).toBe(2);
 });
 test('an open stretch with no end yet counts up to now; a short log charges nothing less by guessing',()=>{
  const open=fresh({playLog:[{s:DAY0+H}]});
  for(let m=1;m<=5;m++)event(open,m,DAY0,DAY0+H+5*60);
  expect(open.consumed).toBe(5);
  const unknown=fresh({playLogSince:DAY0+H});
  for(let m=1;m<=26;m++)event(unknown,m,DAY0,DAY0+8*H);
  expect(unknown.consumed).toBe(26);
 });
});

describe('the debt carried in from yesterday, once',()=>{
 test('yesterday never opened by the app: the debt that came from it goes, never below 0',()=>{
  const s=fresh({debtIn:60,consumedByDay:{yesterday:70}});
  repair(s,DAY0,DAY0+8*H);
  expect(s.debtIn).toBe(0);expect(s.consumedByDay.yesterday).toBe(0);
 });
 test('only the part over the open minutes comes off, and it runs once',()=>{
  const s=fresh({debtIn:60,consumedByDay:{yesterday:50},playLog:[{s:DAY0-20*H,e:DAY0-20*H+30*60}]});
  repair(s,DAY0,DAY0+8*H);
  expect(s.debtIn).toBe(41); // 50 used, 31 open → 19 off
  s.debtIn=60;repair(s,DAY0,DAY0+8*H);expect(s.debtIn).toBe(60);
 });
 test('a log that does not cover yesterday changes nothing',()=>{
  const s=fresh({debtIn:60,consumedByDay:{yesterday:70},playLogSince:DAY0-2*H});
  repair(s,DAY0,DAY0+8*H);
  expect(s.debtIn).toBe(60);
 });
});

describe('the Swift source keeps the same order',()=>{
 const update=swift.slice(swift.indexOf('static func update<T>'),swift.indexOf('static func dayStart'));
 test('capped before the day closes (so the debt uses the capped figure) and after every write',()=>{
  expect(update.indexOf('capConsumedToOpenUse(&state)')).toBeLessThan(update.indexOf('if state.day != dayKey()'));
  expect(update.lastIndexOf('capConsumedToOpenUse(&state)')).toBeGreaterThan(update.indexOf('recordPlay(&state)'));
  expect(update.indexOf('repairDebtFromClosedApps(&state)')).toBeGreaterThan(update.indexOf('if state.day != dayKey()'));
 });
 test('the cap moves the base down with it, the repair runs once and never adds debt',()=>{
  expect(swift).toContain('state.monitoringBaseConsumed = (state.monitoringBaseConsumed ?? 0) - excess');
  expect(swift).toMatch(/guard state\.openUseRepair == nil else \{ return \}\s+state\.openUseRepair = 1/);
  expect(swift).toMatch(/state\.debtIn = max\(0, debt - excess\)[\s\S]{0,160}state\.granted = netGranted\(state\)/);
  expect(swift).toContain('return seconds > 0 ? Int((seconds / 60).rounded(.up)) + 1 : 0');
  expect(swift).toMatch(/if row\.emergency == true \{ return sum \}\s+return sum \+ max\(0\.0, min\(row\.e \?\? end, end\) - max\(row\.s, start\)\)/);
  expect(swift).toContain('guard let start = dayStart(day), let since = state.playLogSince, since <= start else { return nil }');
 });
 test('the extension gets the same file',()=>expect(read('targets/screentime/ScreenTimeState.swift')).toBe(swift));
});

describe('the balance shows the smaller debt at once (Felix review)',()=>{
 // Mirrors netGranted: paid − penalty − debtIn, never below 0. The repair recomputes granted right after the debt.
 const netGranted=(paid:number,penalty:number,debt:number)=>Math.max(0,paid-penalty-debt);
 test('11/8: 86 earned, debt 60 → granted 26; after the repair (debt 0) granted is 86 before any sync',()=>{
  const s=fresh({debtIn:60,consumedByDay:{yesterday:70}});
  expect(netGranted(86,0,s.debtIn!)).toBe(26);
  repair(s,DAY0,DAY0+8*H);
  expect(netGranted(86,0,s.debtIn!)).toBe(86);
 });
});

describe('decision #39 A: an emergency unlock costs its penalty only, not the balance',()=>{
 const granted=30;
 test('10 minutes in an emergency unlock: the balance stays (the penalty is charged elsewhere, unchanged)',()=>{
  const s=fresh({playLog:[{s:DAY0+22*H,e:DAY0+22*H+10*60,emergency:true}]});
  for(let m=1;m<=10;m++)event(s,m,DAY0,DAY0+22*H+10*60);
  expect(s.consumed).toBe(0);expect(granted-s.consumed).toBe(30);
 });
 test('10 minutes of reward use: the balance goes down by 10 (11 with the minute to spare at most)',()=>{
  const s=fresh({playLog:[{s:DAY0+15*H,e:DAY0+15*H+10*60}]});
  for(let m=1;m<=10;m++)event(s,m,DAY0,DAY0+15*H+10*60);
  expect(s.consumed).toBe(10);expect(granted-s.consumed).toBe(20);
 });
 test('reward use first, then an emergency unlock at night: only the reward use counts',()=>{
  const s=fresh({playLog:[{s:DAY0+15*H,e:DAY0+15*H+10*60},{s:DAY0+22*H,e:DAY0+22*H+15*60,emergency:true}]});
  for(let m=1;m<=10;m++)event(s,m,DAY0,DAY0+15*H+10*60);
  for(let m=11;m<=25;m++)event(s,m,DAY0,DAY0+22*H+15*60);
  expect(s.consumed).toBe(11);
 });
 test('the penalty side is untouched: startEmergencyUnlock still adds its penalty and recomputes granted',()=>{
  const mod=read('modules/routine-screen-time/ios/RoutineScreenTimeModule.swift');
  expect(mod).toContain('state.penalty = (state.penalty ?? 0) + penalty');
  expect(mod).toMatch(/state\.penalty = \(state\.penalty \?\? 0\) \+ penalty\s+state\.granted = ScreenTimeStorage\.netGranted\(state\)/);
 });
});

// 11/15 rule: use never makes a carry. repairDebtFromUse lowers, once, the carry an older build worked out with all of
// yesterday's use in it. Mirrors the Swift and checks it gives the new rule's carry wherever it can know it.
describe('one-time repair of a carry from use (noUseDebtSince)',()=>{
 const oldCarry=(x:number,u:number)=>Math.min(60,Math.max(0,x+u));
 const newCarry=(x:number,u:number)=>Math.min(60,Math.max(0,x+Math.min(u,Math.max(0,-x))));
 type R={day:string;debtIn?:number;consumedByDay:Record<string,number>;noUseDebtSince?:string};
 const prevDay=(day:string)=>{const [y,m,d]=day.split('-').map(Number),t=new Date(y,m-1,d-1);return `${t.getFullYear()}-${String(t.getMonth()+1).padStart(2,'0')}-${String(t.getDate()).padStart(2,'0')}`};
 // x = penalty + earlier carry + video − paid, all cleared at 04:00; only the carry and yesterday's use are kept.
 const repairUse=(s:R)=>{
  if(s.noUseDebtSince!==undefined)return;s.noUseDebtSince=s.day;
  const debt=s.debtIn;if(!debt||debt>=60)return;
  const used=s.consumedByDay[prevDay(s.day)];if(!used)return;
  s.debtIn=Math.min(debt,Math.max(0,debt-used));
 };
 test('below 60 it lands exactly on the new carry; at 60 it leaves the debt; it never raises',()=>{
  for(let x=-120;x<=80;x++)for(let u=0;u<=120;u+=3){
   const s:R={day:'2026-11-20',debtIn:oldCarry(x,u),consumedByDay:{'2026-11-19':u}};repairUse(s);
   expect(s.debtIn!).toBeLessThanOrEqual(oldCarry(x,u));
   expect(s.debtIn!).toBeGreaterThanOrEqual(newCarry(x,u));
   if(oldCarry(x,u)<60)expect(s.debtIn).toBe(newCarry(x,u));
  }
 });
 test('it records the day it ran, runs once, and uses exactly the day before (a missing entry: no repair)',()=>{
  const s:R={day:'2026-11-20',debtIn:40,consumedByDay:{'2026-11-18':30}};repairUse(s);
  expect(s).toMatchObject({debtIn:40,noUseDebtSince:'2026-11-20'});
  const t:R={day:'2026-11-20',debtIn:40,consumedByDay:{'2026-11-19':30}};repairUse(t);
  expect(t).toMatchObject({debtIn:10,noUseDebtSince:'2026-11-20'});
  t.debtIn=40;repairUse(t);expect(t.debtIn).toBe(40);
 });
 test('the Swift step: after the rollover and the build 55 repair; a new-build rollover sets the switch day first',()=>{
  const update=swift.slice(swift.indexOf('static func update<T>'),swift.indexOf('static func dayStart'));
  expect(update.indexOf('repairDebtFromUse(&state)')).toBeGreaterThan(update.indexOf('repairDebtFromClosedApps(&state)'));
  expect(update).toMatch(/if state\.day != dayKey\(\) \{[\s\S]{0,200}if state\.noUseDebtSince == nil \{ state\.noUseDebtSince = dayKey\(\) \}/);
  expect(update.indexOf('state.noUseDebtSince = dayKey()')).toBeLessThan(update.indexOf('let usedForDebt'));
  expect(swift).toContain('var noUseDebtSince: String? = nil');
  expect(swift).toMatch(/guard state\.noUseDebtSince == nil else \{ return \}\s+state\.noUseDebtSince = state\.day/);
  expect(swift).toContain('let debt = state.debtIn, debt > 0, debt < 60');
  expect(swift).toContain('let yesterday = dayKey(Date(timeIntervalSince1970: start - 3_600))');
  expect(swift).toContain('guard let used = state.consumedByDay?[yesterday], used > 0 else { return }');
  expect(swift).toMatch(/let next = max\(0, debt - used\)\s+guard next < debt else \{ return \}\s+state\.debtIn = next\s+state\.granted = netGranted\(state\)/);
  expect(swift).toContain('"noUseDebtSince": state.noUseDebtSince ?? ""');
  expect(swift).not.toContain('useDebtRepair');
 });
});
