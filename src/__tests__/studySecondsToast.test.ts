import {Rating} from 'ts-fsrs';
import {addDeck,answerAdditionalWord,answerWord,emptyData,getDay,nextStudyWord,planStudy,routineDay,startAdditionalStudy} from '../lib/routineModel';
import {connectGradeSwitch,gradeBonusMinutes} from '../lib/wordGrade';
import {MY_DECK_ID} from '../lib/myWordsId';
import {captureStudySecondsReceipt,confirmStudySecondsReceipt,createStudySecondsBoundary,studySecondsWordStepTitle,studySecondsCompletionDetail} from '../features/routine/studySecondsToast';

import type {Grade} from 'ts-fsrs';
jest.mock('../lib/supabase',()=>({supabase:{}}));
const now=new Date('2026-11-12T09:00:00+09:00'),day=routineDay(now);
function seed(count=12){const d=addDeck(emptyData(),'toast',Array.from({length:count},(_,i)=>({front:`word${i}`,back:'뜻'})),'toast',now);d.newLimit=count;return planStudy(d,day);}
function transaction(grade:Grade=Rating.Good,before=seed()){
 const word=nextStudyWord(before,day,'full',now)!;
 const after=answerWord(before,day,word.id,grade,now,1,'full',undefined,word.card.reps);
 return {before,after,wordId:word.id,receipt:captureStudySecondsReceipt(before,after,day,word.id)};
}
beforeEach(()=>connectGradeSwitch(()=>true));
afterEach(()=>connectGradeSwitch(()=>true));

test.each([[Rating.Good,1],[Rating.Easy,2]] as const)('receipt uses the actual transaction delta for grade %s', (grade,seconds)=>{
 const t=transaction(grade);expect(t.receipt).toMatchObject({day,wordId:t.wordId,seconds,text:`+${seconds}초 적립`,reviewId:t.after.reviewHistory!.at(-1)!.id});
 expect(t.receipt!.eventKey).toContain(t.after.reviewHistory!.at(-1)!.id);
 expect(confirmStudySecondsReceipt(t.receipt,t.after,day)).toEqual(t.receipt);
});
test.each([Rating.Again,Rating.Hard] as const)('zero delta grade %s never creates a receipt',grade=>{
 const t=transaction(grade);expect(t.receipt).toBeNull();
});
test('switch off and a model no-op create no receipt even when the grade button predicted a reward',()=>{
 const before=seed(),wordId=nextStudyWord(before,day,'full',now)!.id;
 connectGradeSwitch(()=>false);const after=answerWord(before,day,wordId,Rating.Easy,now,1);
 expect(captureStudySecondsReceipt(before,after,day,wordId)).toBeNull();
 expect(captureStudySecondsReceipt(before,before,day,wordId)).toBeNull();
});
test('a card already rewarded today is not advertised again',()=>{
 const before=seed(),wordId=nextStudyWord(before,day,'full',now)!.id;
 before.days[day]={...getDay(before,day),gradeBonus:{seconds:2,ids:[wordId]}};
 const after=answerWord(before,day,wordId,Rating.Good,now,1);
 expect(captureStudySecondsReceipt(before,after,day,wordId)).toBeNull();
});
test('own words in an explicit additional study retain study-only behavior',()=>{
 let before=addDeck(emptyData(),'my words',[{front:'自分',back:'자신'}],MY_DECK_ID,now);
 before=startAdditionalStudy(before,day,'new',1,now,MY_DECK_ID);
 const word=before.words[0],after=answerAdditionalWord(before,day,word.id,Rating.Easy,now,1,MY_DECK_ID,word.card.reps);
 expect(captureStudySecondsReceipt(before,after,day,word.id)).toBeNull();
});
test('60-second wallet conversion is untouched and display still reports only this answer delta',()=>{
 const before=seed();before.days[day]={...getDay(before,day),gradeBonus:{seconds:59,ids:[]}};
 const t=transaction(Rating.Easy,before);expect(t.receipt!.text).toBe('+2초 적립');
 expect(gradeBonusMinutes(getDay(t.after,day))).toBe(1);
});
test('a later batch snapshot can acknowledge a receipt without counting its total as a new delta',()=>{
 const first=transaction(),next=nextStudyWord(first.after,day,'full',now)!;
 const later=answerWord(first.after,day,next.id,Rating.Good,new Date(now.getTime()+1),1);
 expect(confirmStudySecondsReceipt(first.receipt,later,day)).toEqual(first.receipt);
 const second=captureStudySecondsReceipt(first.after,later,day,next.id);
 expect(second!.text).toBe('+1초 적립');expect(second!.eventKey).not.toBe(first.receipt!.eventKey);
});
test('an unsaved, reverted, wrong-day or unrelated-word snapshot cannot confirm a payout',()=>{
 const t=transaction();expect(confirmStudySecondsReceipt(t.receipt,t.before,day)).toBeNull();
 expect(confirmStudySecondsReceipt(t.receipt,t.after,'2026-11-13')).toBeNull();
 expect(captureStudySecondsReceipt(t.before,t.after,day,'other-word')).toBeNull();
 const reverted={...t.after,reviewHistory:t.after.reviewHistory!.map(e=>({...e,voidedAt:now.toISOString()}))};
 expect(confirmStudySecondsReceipt(t.receipt,reverted,day)).toBeNull();
});
test('focus ABA, account ABA, day rollover, background and unmount discard the original display generation',()=>{
 const boundary=createStudySecondsBoundary();const a={account:'fake-a',day,focused:true,foreground:true};
 boundary.update(a);const first=boundary.capture();expect(boundary.isCurrent(first,day)).toBe(true);
 boundary.update({...a,focused:false});boundary.update(a);expect(boundary.isCurrent(first,day)).toBe(false);
 const focus=boundary.capture();boundary.update({...a,account:'fake-b'});boundary.update(a);expect(boundary.isCurrent(focus,day)).toBe(false);
 const account=boundary.capture();boundary.update({...a,day:'2026-11-13'});expect(boundary.isCurrent(account,'2026-11-13')).toBe(false);
 boundary.update(a);const fresh=boundary.capture();boundary.update({...a,foreground:false});boundary.update(a);expect(boundary.isCurrent(fresh,day)).toBe(false);
 const mounted=boundary.capture();boundary.dispose();expect(boundary.isCurrent(mounted,day)).toBe(false);
});
test('existing feedback visibly includes the exact saved seconds instead of silently covering them',()=>{
 const receipt=transaction(Rating.Easy).receipt!;
 expect(studySecondsWordStepTitle(5,receipt)).toContain('+5분');
 expect(studySecondsWordStepTitle(5,receipt)).toContain('+2초 적립'); // title is visible even in the legacy small/night pill
 expect(studySecondsCompletionDetail('완료 · 이번 채점 적립 +5분',receipt)).toContain('+2초 적립');
 expect(studySecondsCompletionDetail('완료',null)).toBe('완료');
});
