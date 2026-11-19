// 11/16 집중 첫 화면의 줄은 저장된 기록에서만: 최근 공부(예전 수능 기록 포함), 최근 계획 칩, 과목 타일 아래 한 줄.
import {emptyData,type RoutineData} from '../lib/routineModel';
import {finishFocusRun,saveFocusPlan,startBookTimer} from '../lib/bookStudy';
import {daysBetween,lastStudiedLabel,recentMeta,recentPlanTexts,recentStudies,todayFocusMinutes} from '../lib/focusHome';

const day=(d:number,h=10)=>new Date(2026,10,d,h).getTime();
function studied(data:RoutineData,id:string,subject:string,plan:string,at:number,seconds:number){
 const planned=saveFocusPlan(data,'plan-'+id,subject,plan,at);
 const timed=startBookTimer(planned,'timer-'+id,subject,at+1000,120,'output');
 return finishFocusRun(timed,at+1000+seconds*1000);
}

test('예전 수능 기록(계획 전 공부)도 최근 공부에 나오고, 계획 공부는 계획 한 줄이 제목이다',()=>{
 let data:RoutineData={...emptyData(),bookSessions:[{id:'old',subject:'수능',startedAt:new Date(day(1)).toISOString(),completedAt:new Date(day(1)+1500000).toISOString(),seconds:1500,note:'수학 기출 3개',next:''}]};
 data=studied(data,'a','일본어','N3 문법 10개 읽기',day(14),300);
 const rows=recentStudies(data);
 expect(rows.map(r=>r.subject)).toEqual(['일본어','수능']);
 expect(rows[0]).toMatchObject({text:'N3 문법 10개 읽기',seconds:300,plan:{subject:'일본어',text:'N3 문법 10개 읽기'}});
 expect(rows[1]).toMatchObject({text:'수학 기출 3개',seconds:1500});expect(rows[1].plan).toBeUndefined();
 expect(recentMeta(rows[0],'2026-11-15')).toBe('어제 · 일본어 · 5분');
 expect(recentMeta(rows[1],'2026-11-15')).toBe('11/1 · 수능 · 25분');
});

test('필기 글자와 받은 분은 그 계획 묶음의 기록에서만 센다',()=>{
 let data=studied(emptyData(),'a','영어','단어 20개',day(15),100);
 const cycle=data.focusPlans![0].cycleId;
 data={...data,handwritingReceipts:[{id:'r1',imageHash:'h',subject:'영어',at:new Date(day(15,11)).toISOString(),day:'2026-11-15',lines:[],languages:[],units:340,duplicateUnits:0,minutes:5,policyVersion:1,focusCycle:cycle,rewardStatus:'earned'},{id:'r2',imageHash:'h2',subject:'영어',at:new Date(day(15,11)).toISOString(),day:'2026-11-15',lines:[],languages:[],units:99,duplicateUnits:0,minutes:3,policyVersion:1,focusCycle:'other',rewardStatus:'earned'}] as any};
 const [row]=recentStudies(data);
 expect(row.chars).toBe(340);expect(row.minutes).toBe(5);
 expect(recentMeta(row,'2026-11-15')).toBe('오늘 · 영어 · 2분 · 필기 340자');
});

test('최근 계획 칩: 최근 것부터 서로 다른 계획 다섯 개',()=>{
 let data=emptyData();
 const texts=['가','나','가','다','라','마','바'];
 texts.forEach((t,i)=>{data=studied(data,String(i),'기타',t,day(1+i),60);});
 expect(recentPlanTexts(data)).toEqual(['바','마','라','다','가']);
 expect(recentPlanTexts(emptyData())).toEqual([]);
});

test('과목 타일 한 줄: 오늘 N분 · 어제 · N일 전 · 아직 없음',()=>{
 const rows=(subject:string,d:number,seconds:number)=>({id:subject+d,subject,startedAt:new Date(day(d)).toISOString(),completedAt:new Date(day(d)+seconds*1000).toISOString(),seconds,note:'',next:''});
 const data:RoutineData={...emptyData(),bookSessions:[rows('일본어',15,1920),rows('영어',14,600),rows('기타',12,600),rows('일본어',10,60)]};
 expect(lastStudiedLabel(data,'일본어','2026-11-15')).toBe('오늘 32분');
 expect(lastStudiedLabel(data,'영어','2026-11-15')).toBe('어제');
 expect(lastStudiedLabel(data,'기타','2026-11-15')).toBe('3일 전');
 expect(lastStudiedLabel(data,'전기공사기사 실기','2026-11-15')).toBe('아직 없음');
 expect(todayFocusMinutes(data,'2026-11-15')).toBe(32);
 expect(daysBetween('2026-10-31','2026-11-02')).toBe(2);
});
