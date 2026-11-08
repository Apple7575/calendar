// 대표님 #35 A: 휴식 뒤(1~4단계)에는 시계와 '다음 ○분까지'를 휴식 버튼에 맞춘다. 예외: 마지막 단계는 쌓인 시간 25:00에 마무리 휴식이 열린다.
import {earned,emptyData,getDay,routineDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {canStartBreak,claimFocusPlan,focusBreakWait,focusClockLag,focusRampStatus,focusRoundProgress,focusRunCredit} from '../lib/focusRamp';
import {skipBookBreak,startBookTimer,takeEarnedBreak} from '../lib/bookStudy';
import {focusQuitPenalty} from '../lib/focusPenalty';
import {PROPOSED_MONEY_RATES,moneySummary,startMoneyRewards} from '../lib/moneyRewards';
jest.mock('../lib/supabase',()=>({supabase:{}}));
const at=new Date(2026,10,8,9).getTime(),subject='수능',key=routineDay(new Date(at)),t=(s:number)=>at+s*1000;
const running=()=>startBookTimer(claimFocusPlan(startMoneyRewards(emptyData(),key,'w',PROPOSED_MONEY_RATES,new Date(at)),'plan',subject,'기출 1번',at),'run',subject,at,120,'output');
const rest=(d:RoutineData,s:number)=>{const n=takeEarnedBreak(d,t(s));if(n===d)throw new Error('rest refused at '+s);return n;};
const back=(d:RoutineData,s:number,id:string)=>skipBookBreak(d,d.bookTimer!.id,id,t(s));
const clock=(d:RoutineData,s:number)=>focusRoundProgress(d,Math.max(0,focusRunCredit(d,t(s))-focusClockLag(d,t(s))),t(s));

test('stages 1-4: after a rest with 30 s over, the clock reaches the next mark exactly when the rest button opens',()=>{
 const d=back(rest(running(),150),160,'run2');
 expect(focusRampStatus(d,t(160)).level).toBe(2);
 expect(focusClockLag(d,t(160))).toBe(30);
 expect(canStartBreak(d,t(160+179))).toBe(false);
 expect(clock(d,160+179).studied).toBeLessThan(clock(d,160+179).required);
 expect(canStartBreak(d,t(160+180))).toBe(true);
 expect(clock(d,160+180)).toEqual({studied:300,required:300});
 expect(focusBreakWait(d,t(160+100))).toBe(80);
});
/** 2·5·10·15분에서 쉬고, 4단계에서 30초 더 하고 쉰다 → 마지막 단계는 30초를 쉰 몫으로 들고 시작한다. */
const lastStage=()=>{let d=back(rest(running(),120),130,'r2');d=back(rest(d,310),320,'r3');d=back(rest(d,620),630,'r4');d=back(rest(d,960),970,'r5');return d;};
test('the last stage closes at 25:00 whatever was rested before',()=>{
 const d=lastStage();
 expect(focusRampStatus(d,t(970)).level).toBe(5);
 expect(d.bookTimer?.restedCredit).toBe(30);
 expect(focusClockLag(d,t(970))).toBe(0);
 expect(focusBreakWait(d,t(1000))).toBe(0);
 expect(canStartBreak(d,t(970+569))).toBe(false);
 expect(canStartBreak(d,t(970+570))).toBe(true);
 expect(clock(d,970+570)).toEqual({studied:1500,required:1500});
});
test('the rest at 25:00 pays the same minutes and money as one taken later, and the penalty rule is unchanged',()=>{
 const d=lastStage(),now=rest(d,970+570),later=rest(d,970+600);
 expect(earned(getDay(now,key))).toBe(earned(getDay(later,key)));
 expect(moneySummary(now).balance).toBe(moneySummary(later).balance);
 for(const s of [971,1000,1200,1500])expect(focusQuitPenalty(d,t(s))).toEqual(focusQuitPenalty({...d,bookTimer:{...d.bookTimer!,restedCredit:undefined}},t(s)));
});
test('no rest taken: no lag anywhere, so the clock and button are as before',()=>{
 const d=running();
 for(const s of [30,119,120,200])expect(focusClockLag(d,t(s))).toBe(0);
 expect(canStartBreak(d,t(119))).toBe(false);expect(canStartBreak(d,t(120))).toBe(true);
});
