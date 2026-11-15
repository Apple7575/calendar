// 말하기 새 디자인(11/15) 화면 계산: 보상 막대 칸, 지금 문장, 노래방 읽은 자리, 점수 비교.
import {emptyData} from '../lib/routineModel';
import {deltaLabel,liveLines,readUpTo,rewardCells,scoreDeltas,scoreTrail,shortDay,todayChars} from '../features/routine/speaking/speakingViewModel';

const DAY='2026-11-15';
const withDay=(chars:number,steps:number)=>({...emptyData(),days:{[DAY]:{speakingRewards:{chars,steps}}}} as any);

test('reward cells: paid steps full, the current step part-filled, the next one empty; today counts every step',()=>{
 const r=rewardCells(withDay(300,1),DAY);
 expect(r.cells).toEqual([1,300/1000,0]);
 expect(r.today).toBe(500+300);expect(r.moreChars).toBe(700);
 expect(todayChars(withDay(300,1),DAY,50)).toBe(850);
 const live=rewardCells(withDay(300,1),DAY,800);
 expect(live.upcomingSteps).toBe(1);expect(live.cells.slice(0,2)).toEqual([1,1]);
 expect(rewardCells(emptyData(),DAY).cells).toEqual([0,0]);
});
test('live lines keep the current sentence and only two before it',()=>{
 expect(liveLines('하나입니다. 둘입니다. 셋입니다. 지금 말하는 중')).toEqual({past:['둘입니다.','셋입니다.'],current:'지금 말하는 중'});
 expect(liveLines('')).toEqual({past:[],current:''});
 const long='가나다 '.repeat(40).trim(),l=liveLines(long);
 expect(l.current.length).toBeLessThanOrEqual(90);expect(l.past.length).toBeGreaterThan(0);
});
test('karaoke: reads up to the last matched letter, skips misheard letters, and paints the punctuation after it',()=>{
 const src='저는 일정을 맞췄어요. 매주 회의를 열었어요.';
 expect(readUpTo(src,'')).toBe(0);
 expect(src.slice(0,readUpTo(src,'저는 일정을 맞췄어요'))).toBe('저는 일정을 맞췄어요.');
 expect(src.slice(0,readUpTo(src,'저는 일증을 맞췄'))).toBe('저는 일정을 맞췄');
 expect(readUpTo(src,src)).toBe(src.length);
 expect(readUpTo('Hello, world!','hello wor')).toBe('Hello, wor'.length);
});
test('score rings compare with last time',()=>{
 const d=scoreDeltas({content:4,structure:3,delivery:5},{content:3,structure:3,delivery:5});
 expect(d.content).toEqual({now:4,diff:1});expect(deltaLabel(d.content.diff)).toBe('▲1');expect(deltaLabel(d.structure.diff)).toBe('그대로');
 expect(deltaLabel(-2)).toBe('▼2');expect(scoreDeltas({content:4,structure:3,delivery:5}).content.diff).toBeNull();expect(deltaLabel(null)).toBe('');
 expect(scoreTrail(2,{content:3,structure:3,delivery:3},{content:4,structure:3,delivery:4})).toBe('2회 · 내용 3→4 · 구조 3 · 전달력 3→4');
 expect(scoreTrail(1,undefined,undefined,412)).toBe('1회 · 412자');
 expect([shortDay(DAY,DAY),shortDay('2026-11-14',DAY),shortDay('2026-11-03',DAY)]).toEqual(['오늘','어제','11/3']);
});
