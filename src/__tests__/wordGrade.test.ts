import {Grade,Rating} from 'ts-fsrs';
import {addDeck,answerAdditionalWord,answerWord,earned,emptyData,getDay,nextAdditionalWord,nextStudyWord,planStudy,routineDay,startAdditionalStudy} from '../lib/routineModel';
import {wordRewardStatus} from '../lib/studyRewards';
import {undoStudyAnswer,validateStudyState} from '../lib/studyHistory';
import {connectGradeSwitch,GRADE_SECONDS,gradeRewardSeconds,gradeBonusMinutes,gradeBonusSeconds,wordHonesty} from '../lib/wordGrade';
const setGradeSwitchForTest=(on:boolean)=>connectGradeSwitch(()=>on);
import {rewardSyncExtras} from '../lib/focusPenalty';
import {validateRoutineData} from '../lib/safeLoad';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/** BL-26 (대표님 결정 #29): 다시·어려움 0초, 좋음 1초, 쉬움 2초를 바로 준다. 10장마다 +5분·rounds·돈은 그대로. */
const now=new Date(2026,10,8,9),key=routineDay(now);
function seed(count=50){let data=addDeck(emptyData(),'test',Array.from({length:count},(_,i)=>({front:`w${i}`,back:'뜻'})),'test',now);data.newLimit=count;return planStudy(data,key);}
const next=(d:ReturnType<typeof seed>)=>nextStudyWord(d,key,'full',now)!.id;
const answer=(d:ReturnType<typeof seed>,grade:Parameters<typeof answerWord>[3])=>answerWord(d,key,next(d),grade,now,1);

test('the seconds per button: again 0, hard 0, good 1, easy 2',()=>{
 expect(GRADE_SECONDS).toEqual({[Rating.Again]:0,[Rating.Hard]:0,[Rating.Good]:1,[Rating.Easy]:2});
 let d=seed();
 d=answer(d,Rating.Easy);expect(gradeBonusSeconds(getDay(d,key))).toBe(2);
 d=answer(d,Rating.Good);expect(gradeBonusSeconds(getDay(d,key))).toBe(3);
 d=answer(d,Rating.Hard);expect(gradeBonusSeconds(getDay(d,key))).toBe(3);
 d=answer(d,Rating.Again);expect(gradeBonusSeconds(getDay(d,key))).toBe(3);
});

test('a card pays its seconds once a day, even when it comes back the same day',()=>{
 let d=seed(5);const id=next(d);
 d=answerWord(d,key,id,Rating.Good,now,1);
 const again=nextStudyWord(d,key,'full',now)?.id===id?answerWord(d,key,id,Rating.Good,now,1):d;
 expect(gradeBonusSeconds(getDay(again,key))).toBe(1);
});

test('seconds become wallet minutes every 60 seconds and count in the day total',()=>{
 let d=seed(40);for(let i=0;i<29;i++)d=answer(d,Rating.Easy);
 expect(gradeBonusSeconds(getDay(d,key))).toBe(58);expect(gradeBonusMinutes(getDay(d,key))).toBe(0);
 const before=earned(getDay(d,key));
 d=answer(d,Rating.Easy);
 expect(gradeBonusMinutes(getDay(d,key))).toBe(1);
 expect(earned(getDay(d,key))).toBe(before+1+0);
});

test('the 10-card +5 minutes, rounds and money stay exactly as before',()=>{
 let d=seed(30);for(let i=0;i<25;i++)d=answer(d,Rating.Easy);
 expect(wordRewardStatus(d,key)).toMatchObject({rounds:2,pending:0,required:20});
 expect(getDay(d,key).paid.words).toBe(10);
 // 돈의 단어 몫은 rounds만 본다(moneyRewards basis: words=wordRewards.rounds). 초 보상은 rounds·paid·bonus.words를 바꾸지 않는다.
 expect(getDay(d,key).bonus?.words??0).toBe(0);
});

test('additional study pays the same seconds',()=>{
 let d=addDeck(emptyData(),'test',Array.from({length:20},(_,i)=>({front:`w${i}`,back:'뜻'})),'test',now);d.newLimit=0;d=planStudy(d,key);d=startAdditionalStudy(d,key,'new',3,now);
 for(const g of [Rating.Easy,Rating.Good,Rating.Hard] as Grade[])d=answerAdditionalWord(d,key,nextAdditionalWord(d,key,now)!.id,g,now,1);
 expect(gradeBonusSeconds(getDay(d,key))).toBe(3);
});

test('undoing an answer takes its seconds back',()=>{
 let d=seed();d=answer(d,Rating.Easy);d=answer(d,Rating.Easy);
 d=undoStudyAnswer(d,key,now);
 expect(gradeBonusSeconds(getDay(d,key))).toBe(2);
 validateStudyState(JSON.parse(JSON.stringify(d)));
});

test('the phone gets the minutes with the photo minutes, so no build needs a new key',()=>{
 let d=seed(40);for(let i=0;i<30;i++)d=answer(d,Rating.Easy);
 expect(rewardSyncExtras(d,key,{supportsHandwritingRewards:true,supportsMinuteHandwriting:true}).handwriting).toBe(1);
});

test('records with the new day field pass the record check; a broken one is refused',()=>{
 let d=seed();d=answer(d,Rating.Easy);
 expect(()=>validateRoutineData(d)).not.toThrow();
 const bad={...d,days:{...d.days,[key]:{...getDay(d,key),gradeBonus:{seconds:-1,ids:[]}}}};
 expect(()=>validateRoutineData(bad)).toThrow();
});

test('honesty: good or easy cards that were good or better at their next review',()=>{
 const ev=(wordId:string,day:string,grade:number,voidedAt?:string)=>({wordId,day,grade,...(voidedAt?{voidedAt}:{})});
 const history=[
  ev('a','2026-11-01',Rating.Good),ev('a','2026-11-03',Rating.Good),ev('a','2026-11-05',Rating.Easy),   // honest twice
  ev('b','2026-11-01',Rating.Easy),ev('b','2026-11-04',Rating.Again),  // not
  ev('c','2026-11-01',Rating.Good),ev('c','2026-11-01',Rating.Easy),   // same day: no next review yet
  ev('d','2026-11-01',Rating.Hard),ev('d','2026-11-02',Rating.Good),   // hard is not counted
  ev('e','2026-11-01',Rating.Easy),ev('e','2026-11-02',Rating.Easy,'2026-11-02T00:00:00Z'), // voided next: no next review
 ];
 expect(wordHonesty(history as never)).toEqual({checked:3,honest:2,rate:2/3});
 expect(wordHonesty(history as never,{from:'2026-11-02'})).toEqual({checked:1,honest:1,rate:1});
 expect(wordHonesty([])).toEqual({checked:0,honest:0,rate:null});
});

test('with the switch off no new seconds are given; seconds already given stay',()=>{
 let d=seed();d=answer(d,Rating.Easy);
 setGradeSwitchForTest(false);
 try{d=answer(d,Rating.Easy);expect(gradeBonusSeconds(getDay(d,key))).toBe(2);}finally{setGradeSwitchForTest(true);}
 d=answer(d,Rating.Good);expect(gradeBonusSeconds(getDay(d,key))).toBe(3);
});

test('BL-115: the button text (gradeRewardSeconds) is exactly what the answer then pays, and 0 once a card was counted or the switch is off',()=>{
 let d=seed(6);
 for(const grade of [Rating.Again,Rating.Hard,Rating.Good,Rating.Easy] as Grade[]){
  const id=next(d),shown=gradeRewardSeconds(getDay(d,key),id,grade),before=gradeBonusSeconds(getDay(d,key));
  d=answerWord(d,key,id,grade,now,1);expect(gradeBonusSeconds(getDay(d,key))-before).toBe(shown);
 }
 const counted=getDay(d,key).gradeBonus!.ids[0];expect(gradeRewardSeconds(getDay(d,key),counted,Rating.Easy)).toBe(0);
 setGradeSwitchForTest(false);try{expect(gradeRewardSeconds(getDay(d,key),'other',Rating.Easy)).toBe(0);}finally{setGradeSwitchForTest(true);}
});
