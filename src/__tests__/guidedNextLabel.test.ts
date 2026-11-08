// BL-47 (Diana weekly check 2 W2-2): the "다음 행동" line named the step you were on. The saved checks can be shorter than
// the steps (empty on a fresh evening), so marking the current step through them did nothing.
import {guidedNextLabel} from '../lib/dailyPlan';

jest.mock('../lib/supabase',()=>({supabase:{}}));
const evening=[{id:'tomorrow',title:'내일 준비'},{id:'review',title:'하루 정리'},{id:'wash-night',title:'씻기·양치'},{id:'wind-down',title:'화면 없이 쉬기'}];
const morning=[{id:'bed',title:'이불 정리'},{id:'wash',title:'씻기·양치'},{id:'medicine',title:'복약 확인'}];

test('a fresh evening, on step 1 "내일 준비": the next is "하루 정리", not step 1 again',()=>{
 expect(guidedNextLabel({steps:evening,required:[0,1,2],done:[],skipped:[],current:0,started:true})).toBe('다음 행동: 하루 정리');
});
test('before starting, the line names the first step to do',()=>{
 expect(guidedNextLabel({steps:morning,required:[0,1,2],done:[],skipped:[],current:0,started:false})).toBe('첫 행동: 이불 정리');
});
test('checks shorter than the steps (old saves) still count what is done',()=>{
 expect(guidedNextLabel({steps:morning,required:[0,1,2],done:[true],skipped:[],current:1,started:true})).toBe('다음 행동: 복약 확인');
});
test('a skipped step is offered last, as the screen does',()=>{
 expect(guidedNextLabel({steps:evening,required:[0,1,2],done:[],skipped:['review'],current:0,started:true})).toBe('다음 행동: 씻기·양치');
});
test('on the last open step there is no next line',()=>{
 expect(guidedNextLabel({steps:evening,required:[0,1,2],done:[true,true],skipped:[],current:2,started:true})).toBeNull();
 expect(guidedNextLabel({steps:evening,required:[0,1,2],done:[true,true,true],skipped:[],current:undefined,started:true})).toBeNull();
});
test('the routine screen uses it',()=>{
 const src=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/GuidedRoutineScreen.tsx'),'utf8');
 expect(src).toContain('guidedNextLabel({steps,required,done,skipped,current,started})');
});
