jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import {emptyData,type RoutineData} from '../../../src/lib/routineModel';
import {clockLabel,compare,formatReport,leftoverByDay,median,studyDayOld,weekRows} from '../weeklyMetrics';

// Fake data only. Weeks start on Mondays: 2026-10-05, 10-12, 10-19, 10-26, 11-02 (install), 11-09 …
const at=(day:string,h:number,m=0)=>{const [y,mo,d]=day.split('-').map(Number);return new Date(y,mo-1,d,h,m);};
const session=(id:string,day:string,h:number,m=0,seconds=1500,note='비밀 메모')=>({id,subject:'일본어',startedAt:at(day,h,m).toISOString(),completedAt:new Date(at(day,h,m).getTime()+seconds*1000).toISOString(),seconds,note,next:''});
const day=(morning=0)=>({paid:{morning,words:0,gym:0},morning:[],complete:[],responses:0,studySeconds:0});

describe('helpers',()=>{
 it('takes the middle value, and the mean of the two middles',()=>{
  expect(median([])).toBeNull();
  expect(median([3,1,2])).toBe(2);
  expect(median([1,2,3,10])).toBe(2.5);
 });
 it('reads minutes after 04:00 as a clock time, past midnight too',()=>{
  expect(clockLabel(400)).toBe('10:40');
  expect(clockLabel(1260)).toBe('01:00');
  expect(clockLabel(null)).toBe('—');
 });
});

describe('weekRows',()=>{
 const NOW=at('2026-11-10',12).getTime();
 const data:RoutineData={...emptyData(),
  days:{'2026-11-02':day(5),'2026-11-03':day(10),'2026-11-04':day(0)},
  bookSessions:[session('a','2026-11-02',10,40),session('b','2026-11-02',8),session('c','2026-11-03',11),session('d','2026-11-05',1,0,600)],
  emergencyUnlocks:[{id:'e',at:at('2026-11-04',23).toISOString(),day:'2026-11-04',until:0,reason:'비밀 이유',minutes:30,won:3000,order:1}],
  dayPromises:{'2026-11-03':{startAt:'11:00',setAt:'',outcome:{status:'kept',at:'',day:'2026-11-03',minutes:10,won:1000}},'2026-11-04':{startAt:'09:00',setAt:'',outcome:{status:'missed',at:'',day:'2026-11-04',minutes:10,won:1000}}},
  weeklyStakes:{'2026-11-02':{amount:10000,targetDays:5,placedAt:'',status:'lost',studyDays:3}},
  weeklyReviews:{'2026-11-02':{doneAt:'',rule:{kind:'stakeDays',value:4}}},
  money:{id:'w',startedAt:at('2026-11-01',5).toISOString(),rates:{} as never,days:{},entries:[
   {id:'stake:2026-11-02',kind:'adjustment',amount:-10000,at:at('2026-11-02',9).toISOString(),note:'',day:'2026-11-02'},
   {id:'promise:2026-11-03',kind:'adjustment',amount:1000,at:at('2026-11-03',12).toISOString(),note:'',day:'2026-11-03'},
   {id:'promise:2026-11-04',kind:'adjustment',amount:-1000,at:at('2026-11-04',12).toISOString(),note:'',day:'2026-11-04'},
  ]},
 };
 const [w]=weekRows(data,'2026-11-02',NOW);

 it('counts one complete week from saved records',()=>{
  expect(w.weekKey).toBe('2026-11-02');
  expect(w.complete).toBe(true);
  expect(w.studyDays).toBe(3);
  expect(w.studyDaysOld).toBe(3); // every session has a note and no output mode
  expect(w.focus30Days).toBe(1); // 11-02: 25+25 min; 11-03: 25; 11-04: 10
  expect(w.morningDays).toBe(2);
  expect(w.emergencies).toBe(1);
  expect(w.penaltyMinutes).toBe(40); // emergency 30 + missed promise 10
  expect([w.promiseKept,w.promiseMissed,w.promiseSet]).toEqual([1,1,2]);
  expect(w.stake).toEqual({amount:10000,targetDays:5,status:'lost'});
  expect(w.stakeNetWon).toBe(-10000);
  expect(w.promiseNetWon).toBe(0);
  expect(w.rule).toBe('예치금 목표 일수 4일');
 });
 it('takes each day\'s earliest start, with 01:00 counted on the day before',()=>{
  // 11-02 08:00, 11-03 11:00, 11-04 25:00 (the 01:00 session of 11-05) → median 11:00
  expect(w.startDays).toBe(3);
  expect(clockLabel(w.firstStartMedian)).toBe('11:00');
 });
 it('marks the running week as not complete',()=>{
  expect(weekRows(data,'2026-11-02',NOW).at(-1)).toMatchObject({weekKey:'2026-11-09',complete:false});
 });
 it('never prints notes or reasons',()=>{
  const text=formatReport(weekRows(data,'2026-11-02',NOW));
  expect(text).not.toContain('비밀');
  expect(text).toContain('| 2026-11-02 | 3 | 3 | 1 |');
 });
});

describe('studyDayOld',()=>{
 it('counts 500+ output units or a noted non-output session, and nothing else',()=>{
  const out=(day:string,units:number)=>({id:'h'+day,imageHash:'x',subject:'일본어',at:at(day,12).toISOString(),day,lines:[],languages:[],units,duplicateUnits:0,minutes:0,policyVersion:1 as const});
  const data={...emptyData(),
   bookSessions:[{...session('a','2026-11-03',10,0,5400,''),rewardMode:'output' as const},session('b','2026-11-04',10,0,600),{...session('c','2026-11-05',10),rewardMode:'output' as const}],
   handwritingReceipts:[out('2026-11-03',401),out('2026-11-05',500)]} as RoutineData;
  expect(['2026-11-03','2026-11-04','2026-11-05'].map(k=>studyDayOld(data,k))).toEqual([false,true,true]);
 });
});

describe('leftoverByDay',()=>{
 it('fills older days with the app\'s own rule and leaves unknown days out',()=>{
  // 11-03: earned 30, used 12 → 18 left. 11-04: used time unknown → absent.
  const data:RoutineData={...emptyData(),days:{'2026-11-03':day(30)},playLog:{rows:[],coverage:[],consumed:{'2026-11-03':12}}};
  const left=leftoverByDay(data,'2026-11-02',at('2026-11-06',12).getTime());
  expect(left.get('2026-11-03')).toBe(18);
  expect(left.has('2026-11-04')).toBe(false);
 });
 it('keeps a value the app already settled',()=>{
  const data:RoutineData={...emptyData(),days:{'2026-11-03':day(30)},playLog:{rows:[],coverage:[],consumed:{'2026-11-03':12}},interestDays:{'2026-11-03':{unusedMinutes:7,won:0,emergency:false}}};
  expect(leftoverByDay(data,'2026-11-02',at('2026-11-06',12).getTime()).get('2026-11-03')).toBe(7);
 });
});

describe('compare',()=>{
 const row=(weekKey:string,studyDays:number,firstStartMedian:number|null=400)=>({weekKey,complete:true,studyDays,studyDaysOld:studyDays,focus30Days:studyDays,studyHours:studyDays,firstStartMedian,startDays:studyDays,promiseSet:0,promiseKept:0,promiseMissed:0,stake:null,leftoverMinutes:0,leftoverDays10:0,leftoverKnownDays:0,emergencies:1,penaltyMinutes:0,penaltyWon:0,earnedWon:0,interestWon:0,stakeNetWon:0,promiseNetWon:0,morningDays:5,rule:null});
 const rows=[row('2026-09-28',9),row('2026-10-05',3),row('2026-10-12',4),row('2026-10-19',3),row('2026-10-26',2),
  row('2026-11-02',7),row('2026-11-09',5,360),row('2026-11-16',4,350),row('2026-11-23',3,340),row('2026-11-30',5,360)];
 it('uses the 4 weeks before the install week and skips the install week',()=>{
  const c=compare(rows,'2026-11-04');
  expect(c.baselineWeeks).toEqual(['2026-10-05','2026-10-12','2026-10-19','2026-10-26']);
  expect(c.afterWeeks[0]).toBe('2026-11-09');
  expect(c.baseline.studyDays).toBe(3);
  expect(c.baseline.emergencies).toBe(4);
 });
 it('meets M1 when 3 of the first 4 weeks beat the baseline by a day, and M3 at 30 minutes earlier',()=>{
  const c=compare(rows,'2026-11-04');
  expect(c.m1).toEqual({weeksBeating:3,weeksSeen:4,met:true});
  expect(c.m3).toEqual({earlierMinutes:45,met:true});
 });
 it('warns when the baseline has fewer than 4 weeks',()=>{
  expect(formatReport(rows,compare(rows,'2026-11-04'))).not.toContain('약한 근거');
  const short=rows.slice(3);
  expect(formatReport(short,compare(short,'2026-11-04'))).toContain('약한 근거: 기준 주가 2주뿐');
 });
 it('does not judge before 4 weeks have passed',()=>{
  const c=compare(rows.slice(0,8),'2026-11-04');
  expect(c.m1.met).toBeNull();
  expect(c.m3.met).toBeNull();
 });
});
