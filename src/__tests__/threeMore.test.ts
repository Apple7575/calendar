import {emptyData} from '../lib/routineModel';
import {finishFocusRun,pauseBookTimer,startBookTimer} from '../lib/bookStudy';
import {claimFocusPlan} from '../lib/focusRamp';
import {focusQuitPenalty} from '../lib/focusPenalty';
import {startOutputStudy} from '../lib/handwriting';
import {canOfferThreeMore,chooseThreeMore,readThreeMore,startThreeMore,threeMoreLeft} from '../lib/threeMore';
import {parseFeatureSwitches} from '../lib/featureSwitches';
import {makeBackup,validateBackup} from '../lib/routineBackup';
import type {RoutineData} from '../lib/routineModel';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
// A long stage (25 minutes), so three more minutes do not meet the stage on their own and only the new path can waive it.
jest.mock('../lib/focusRamp',()=>{const actual=jest.requireActual('../lib/focusRamp');return {...actual,focusRampStatus:(...args:unknown[])=>({...actual.focusRampStatus(...args),required:1500})};});
const at=new Date(2026,10,8,14).getTime(),sec=1000,subject='전기기사 실기';
const when=(s:number)=>at+s*sec;
const running=(id='run',start=at):RoutineData=>startBookTimer(startOutputStudy(claimFocusPlan(emptyData(),'plan',subject,'기출 1번',start),'draft',subject,new Date(start)),id,subject,start,120,'output');
const penaltyRows=(d:RoutineData)=>(d.focusPenalties??[]).length;

test('without the record the penalty is exactly the old one, and a record for another timer changes nothing',()=>{
 const d=running(),before=[30,61,100,600,1400].map(s=>focusQuitPenalty(d,when(s)));
 expect(before[0]).toBeNull();expect(before[2]).toMatchObject({minutes:10});
 const other={...d,threeMore:{day:'2026-11-08',timerId:'old',mark:0,at:when(0)}};
 expect([30,61,100,600,1400].map(s=>focusQuitPenalty(other,when(s)))).toEqual(before);
});
test('three real minutes after choosing waive the penalty; finishing earlier still charges it',()=>{
 const d=running(),penalty=focusQuitPenalty(d,when(100));
 expect(canOfferThreeMore(d,penalty,when(100))).toBe(true);
 const kept=startThreeMore(d,penalty,when(100));
 expect(threeMoreLeft(kept,when(100))).toBe(180);
 expect(focusQuitPenalty(kept,when(279))).toMatchObject({minutes:10,won:0});
 expect(penaltyRows(finishFocusRun(kept,when(279)))).toBe(1);
 expect(threeMoreLeft(kept,when(280))).toBe(0);
 expect(focusQuitPenalty(kept,when(280))).toBeNull();
 expect(penaltyRows(finishFocusRun(kept,when(280)))).toBe(0);
});
test('paused time does not count toward the three minutes',()=>{
 const kept=pauseBookTimer(startThreeMore(running(),{minutes:10},when(100)),when(160));
 expect(threeMoreLeft(kept,when(5000))).toBe(120);
 expect(focusQuitPenalty(kept,when(5000))).not.toBeNull();
});
test('once a day, by the 04:00 day; off switch and no penalty mean no button',()=>{
 const used=startThreeMore(running(),{minutes:10},when(100));
 expect(canOfferThreeMore(used,{minutes:10},when(200))).toBe(false);
 expect(startThreeMore(used,{minutes:10},when(200))).toBe(used);
 const next=at+(14+1)*3600*sec; // 다음 날 05:00
 expect(canOfferThreeMore({...running('run2',next),threeMore:used.threeMore},{minutes:10},next+100*sec)).toBe(true);
 const fresh=running();
 expect(canOfferThreeMore(fresh,{minutes:10},when(100),false)).toBe(false);
 expect(startThreeMore(fresh,{minutes:10},when(100),false)).toBe(fresh);
 expect(canOfferThreeMore(fresh,null,when(30))).toBe(false);
});
test('a broken saved record reads as nothing and never blocks the penalty',()=>{
 for(const bad of [null,'x',{day:1},{day:'2026-11-08',timerId:'run',mark:-1,at:0},{day:'2026-11-08',timerId:'',mark:0,at:0}]){
  const d={...running(),threeMore:bad} as unknown as RoutineData;
  expect(readThreeMore(d)).toBeNull();
  expect(focusQuitPenalty(d,when(400))).toMatchObject({minutes:10});
 }
});
test('feature switches default on and read broken values as on',()=>{
 expect(parseFeatureSwitches(null)).toEqual({nowCard:true,threeMore:true,recall:true,issueFixed:true,wordGrade:true});
 expect(parseFeatureSwitches('{')).toEqual({nowCard:true,threeMore:true,recall:true,issueFixed:true,wordGrade:true});
 expect(parseFeatureSwitches('{"threeMore":false}')).toEqual({nowCard:true,threeMore:false,recall:true,issueFixed:true,wordGrade:true});
});
test('backup keeps the record and accepts a broken one',()=>{
 const user='00000000-0000-4000-8000-000000000000',d=startThreeMore(running(),{minutes:10},when(100));
 const back=validateBackup(makeBackup(d,user),user) as {data?:RoutineData}|RoutineData;
 expect(JSON.stringify(back)).toContain('"timerId":"run"');
 expect(()=>validateBackup(makeBackup({...d,threeMore:'x'} as unknown as RoutineData,user),user)).not.toThrow();
});
test('choosing from the study screen resumes a paused run, and a refused choice returns the same data',()=>{
 const paused=pauseBookTimer(running(),when(100)),chosen=chooseThreeMore(paused,{minutes:10},when(200));
 expect(chosen.bookTimer?.running).toBe(true);expect(readThreeMore(chosen)?.timerId).toBe('run');
 expect(chooseThreeMore(chosen,{minutes:10},when(250))).toBe(chosen);
 expect(chooseThreeMore(paused,{minutes:10},when(200),false)).toBe(paused);
});
