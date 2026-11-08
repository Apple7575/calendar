import {emptyData,routineDay} from '../lib/routineModel';
import {savePriorityDay,beginPriorityTask} from '../lib/priorityPlan';
import {finishWithoutPhoto,takeEarnedBreak} from '../lib/bookStudy';
import {routineStreak,studiedToday} from '../lib/routineActivity';
import {friendNudge} from '../lib/friendNudge';

/**
 * S2-22 (Mason): after 2 min 17 s of focus without a photo, the Today tab's friend said "오늘 공부는 아직이에요".
 * The bubble asked whether the day's routine was complete; it now asks whether the user studied today (PM decision A).
 * The streak keeps its own rule.
 */
const at=new Date(2026,10,7,18,30).getTime(),key=routineDay(new Date(at)),sec=1000;
const started=()=>beginPriorityTask(savePriorityDay(emptyData(),key,[{id:'t1',subject:'수능',action:'기출 1번',preparation:'',target:'',minimum:120}],new Date(at)),key,'t1',at);
const bubble=(d:ReturnType<typeof emptyData>,now:number)=>friendNudge({now:new Date(now),dayKey:key,todayDone:studiedToday(d,key),closed:null});

test('nothing studied today: the friend still asks to start',()=>{
 expect(studiedToday(emptyData(),key)).toBe(false);
 expect(bubble(emptyData(),at)?.slot).toBe('evening');
});
test('2 min 17 s finished without a photo counts as studied, so the friend stays quiet; the streak rule is unchanged',()=>{
 const d=finishWithoutPhoto(started(),at+137*sec);
 expect(studiedToday(d,key)).toBe(true);expect(bubble(d,at+140*sec)).toBeNull();
 expect(routineStreak(d,key).todayDone).toBe(false);
});
test('while focusing or resting it counts as studied',()=>{
 const focusing=started();
 expect(studiedToday(focusing,key)).toBe(true);
 expect(studiedToday(takeEarnedBreak(focusing,at+137*sec),key)).toBe(true);
});
test('a session from yesterday does not count for today',()=>{
 const d=finishWithoutPhoto(started(),at+137*sec);
 expect(studiedToday(d,routineDay(new Date(at+86400*sec)))).toBe(false);
});
