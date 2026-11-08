import {emptyData,withDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {savePriorityDay,type PriorityTask} from '../lib/priorityPlan';
import {startBookTimer,startBookBreak} from '../lib/bookStudy';
import {homeNowCard,rotatingCharacter} from '../lib/homeNowCard';

jest.mock('../lib/supabase',()=>({supabase:{}}));
const key='2026-11-08',at=(h:number,m=0)=>new Date(2026,10,8,h,m).getTime();
const task=(id='first',subject='전기공사기사 실기'):PriorityTask=>({id,subject,action:'기출 1번 첫 줄 쓰기',preparation:'',target:'',minimum:120});
const yesterday=(d:RoutineData)=>withDay(d,'2026-11-07',x=>({...x,paid:{...x.paid,morning:10},morning:[true,true,true]}));
const fresh=():RoutineData=>({...emptyData(),eveningSteps:['정리','일기']} as unknown as RoutineData);
const base=():RoutineData=>yesterday(fresh());
const morningDone=(d:RoutineData)=>withDay(d,key,x=>({...x,paid:{...x.paid,morning:10},morning:[true,true,true]}));
const eveningDone=(d:RoutineData)=>withDay(d,key,x=>({...x,evening:[true,true]}));
const planned=(d:RoutineData)=>savePriorityDay(d,key,[task()],new Date(at(5)));

test('morning before noon: morning routine first, polar bear, steps show the order bar',()=>{
 const c=homeNowCard(base(),key,at(8));
 expect(c).toMatchObject({kind:'morning',character:'C01',target:{screen:'GuidedRoutine',slot:'morning'}});
 expect(c.steps.map(s=>s.label)).toEqual(['아침','전기공사기사 실기','수능','단어','저녁']);
 expect(c.steps.find(s=>s.current)?.label).toBe('아침');
});
test('the boundary hours: 11:59 still morning, 12:00 drops it, 20:59 not evening, 21:00 evening',()=>{
 expect(homeNowCard(base(),key,at(11,59)).kind).toBe('morning');
 expect(homeNowCard(base(),key,at(12)).kind).toBe('planFocus');
 expect(homeNowCard(base(),key,at(20,59)).kind).not.toBe('evening');
 expect(homeNowCard(base(),key,at(21))).toMatchObject({kind:'evening',character:'C03'});
});
test('morning half done says which step, for the step action',()=>{
 const d=withDay(base(),key,x=>({...x,morning:[true,false,false]}));
 expect(homeNowCard(d,key,at(7))).toMatchObject({kind:'morning',morningStep:1,intro:'A11',button:'이어하기'});
});
test('after morning: the next focus subject; with a plan for it the priority card, without one the plan card',()=>{
 expect(homeNowCard(morningDone(base()),key,at(9))).toMatchObject({kind:'planFocus',subject:'전기공사기사 실기',target:{screen:'PriorityPlan'}});
 expect(homeNowCard(planned(morningDone(base())),key,at(9))).toMatchObject({kind:'priority',subject:'전기공사기사 실기',character:'C04'});
});
test('a custom order is followed: words first',()=>{
 const d={...base(),habitOrderPolicy:{enabled:true,sequence:['words','morning','focus:수능']}} as RoutineData;
 expect(homeNowCard(d,key,at(8))).toMatchObject({kind:'words',character:'C02'});
});
test('order off falls back: morning, then priority, then plan',()=>{
 const off={...base(),habitOrderPolicy:{enabled:false,sequence:['morning','words']}} as RoutineData;
 expect(homeNowCard(off,key,at(8)).kind).toBe('morning');
 expect(homeNowCard(off,key,at(8)).steps).toEqual([]);
 expect(homeNowCard(planned(off),key,at(14)).kind).toBe('priority');
 expect(homeNowCard(off,key,at(14)).kind).toBe('planFocus');
});
test('a running timer always wins, even at night with the evening routine left',()=>{
 const d=startBookTimer(base(),'run','수능',at(21,30),1500);
 expect(homeNowCard(d,key,at(22))).toMatchObject({kind:'focusRun',target:{screen:'FocusTimer'},character:null,topCrop:0}); // #37: 집중 중 친구 없음
 expect(homeNowCard(startBookBreak(d,at(21,40)),key,at(21,41))).toMatchObject({kind:'rest',intro:'A39',loop:'A01',topCrop:.30});
});
test('waiting at the end of a stage (app still locked) is still the focus run, and a rest that ran out is still the rest (Grace review 1)',()=>{
 const d=startBookTimer(base(),'run','수능',at(14),1500);
 const waiting={...d,bookTimer:{...d.bookTimer!,phase:'idle' as const,running:false,awaitingChoice:true}};
 expect(homeNowCard(waiting,key,at(14,30))).toMatchObject({kind:'focusRun',target:{screen:'FocusTimer'},subject:'수능',character:null});
 const rested={...d,bookTimer:{...d.bookTimer!,phase:'idle' as const,running:false,remaining:0,restEndedAt:at(14,35)}};
 expect(homeNowCard(rested,key,at(14,40))).toMatchObject({kind:'rest',target:{screen:'FocusTimer'},subject:'수능'});
});
test('evening done at night means done, with the friend of the day',()=>{
 const d=eveningDone(base());
 const c=homeNowCard(d,key,at(22));
 expect(c).toMatchObject({kind:'done',character:rotatingCharacter(key),target:{screen:'PriorityPlan',day:'2026-11-09'}});
});
test('no evening steps: the evening slot is skipped and left off the bar',()=>{
 const d={...base(),eveningSteps:[]} as unknown as RoutineData;
 const c=homeNowCard(d,key,at(22));
 expect(c.kind).not.toBe('evening');
 expect(c.steps.some(s=>s.goal==='evening')).toBe(false);
});
test('first day and a long break change only the greeting, never during focus or once today has started',()=>{
 expect(homeNowCard(withDay(fresh(),key,x=>({...x,morning:[true,false,false]})),key,at(8)).scene).toBe('normal');
 const first=homeNowCard(fresh(),key,at(8));
 expect(first).toMatchObject({scene:'firstDay',kind:'morning',intro:'A02',character:rotatingCharacter(key)});
 const old=withDay(fresh(),'2026-11-01',x=>({...x,paid:{...x.paid,morning:10},morning:[true,true,true]}));
 expect(homeNowCard(old,key,at(8))).toMatchObject({scene:'longBreak',intro:'A10',loop:'A01'});
 const recent=withDay(fresh(),'2026-11-07',x=>({...x,paid:{...x.paid,morning:10},morning:[true,true,true]}));
 expect(homeNowCard(recent,key,at(8)).scene).toBe('normal');
 expect(homeNowCard(startBookTimer(old,'run','수능',at(8),1500),key,at(8,5)).character).toBeNull();
});
test('the friend of the day is stable within a day and rotates across days',()=>{
 const days=['2026-11-08','2026-11-09','2026-11-10','2026-11-11'].map(rotatingCharacter);
 expect(new Set(days).size).toBe(4);
 expect(rotatingCharacter('2026-11-08')).toBe(days[0]);
});
