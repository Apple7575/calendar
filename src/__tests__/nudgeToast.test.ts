import {createNudgeToastController} from '../lib/nudgeToast';
const DAY='2026-11-12';
beforeEach(()=>jest.useFakeTimers());afterEach(()=>jest.useRealTimers());
test('one text lasts four seconds; same day/text is deduplicated, next day is eligible',()=>{
 const c=createNudgeToastController(),s=c.enter('a');
 expect(c.motivate(s,DAY,'저녁이에요')).not.toBeNull();
 jest.advanceTimersByTime(3999);expect(c.snapshot()?.text).toBe('저녁이에요');
 jest.advanceTimersByTime(1);expect(c.snapshot()).toBeNull();
 expect(c.motivate(s,DAY,'저녁이에요')).toBeNull();expect(c.motivate(s,'2026-11-13','저녁이에요')).not.toBeNull();
});
test('background and account changes discard; ABA and old cleanup cannot replay/clear new scope',()=>{
 const c=createNudgeToastController(),old=c.enter('a');c.motivate(old,DAY,'A');
 c.setForeground(false);expect(c.snapshot()).toBeNull();expect(c.motivate(old,DAY,'B')).toBeNull();
 c.setForeground(true);const b=c.enter('b');c.leave(old);expect(c.motivate(b,DAY,'A')).not.toBeNull();
 const next=c.enter('a');c.leave(b);expect(c.motivate(old,DAY,'late')).toBeNull();expect(c.motivate(next,DAY,'A')).toBeNull();
 expect(c.motivate(next,DAY,'new')).not.toBeNull();
});
test('same reward text for different committed events can show; repeated event cannot',()=>{
 const c=createNudgeToastController(),s=c.enter('a'),t=c.capture(s,DAY,()=>true)!;
 const r={day:DAY,eventKey:'review:card:reps1',text:'+1초 적립',savedDeltaSeconds:1};
 expect(c.reward(t,r)).toBe('shown');expect(c.reward(t,r)).toBe('duplicate');
 expect(c.reward(t,{...r,eventKey:'review:card:reps2'})).toBe('shown');
});
test('stale receipt tokens, zero, fractional and wrong-day deltas are discarded',()=>{
 const c=createNudgeToastController(),s=c.enter('a');let focused=true;const t=c.capture(s,DAY,()=>focused)!;
 const r={day:DAY,eventKey:'r1',text:'+1초',savedDeltaSeconds:1};
 expect(c.reward(t,{...r,savedDeltaSeconds:0})).toBe('discarded');expect(c.reward(t,{...r,savedDeltaSeconds:0.5})).toBe('discarded');
 expect(c.reward(t,{...r,day:'old'})).toBe('discarded');focused=false;expect(c.reward(t,r)).toBe('discarded');
 focused=true;c.enter('b');c.enter('a');expect(c.reward(t,r)).toBe('discarded');
});
test('a receipt captured before background stays stale after foreground returns',()=>{
 const c=createNudgeToastController(),s=c.enter('a'),token=c.capture(s,DAY,()=>true);
 c.setForeground(false);c.setForeground(true);
 expect(c.reward(token,{eventKey:'saved',day:DAY,text:'+1초',savedDeltaSeconds:1})).toBe('discarded');
});
test('existing feedback outranks rewards, rewards outrank motivation; nothing queues',()=>{
 const c=createNudgeToastController(),s=c.enter('a'),t=c.capture(s,DAY,()=>true)!;
 c.motivate(s,DAY,'동기');expect(c.reward(t,{day:DAY,eventKey:'r',text:'+1초',savedDeltaSeconds:1})).toBe('shown');
 expect(c.motivate(s,DAY,'다른 동기')).toBeNull();const release=c.block(s);expect(c.snapshot()).toBeNull();
 expect(c.reward(t,{day:DAY,eventKey:'r2',text:'+1초',savedDeltaSeconds:1,coveredByExistingFeedback:true})).toBe('covered');
 release();jest.advanceTimersByTime(5000);expect(c.snapshot()).toBeNull();
 expect(c.reward(t,{day:DAY,eventKey:'r2',text:'+1초',savedDeltaSeconds:1})).toBe('duplicate');
});
test('blur cancels only its own visible item; native occupancy suppresses all toast',()=>{
 const c=createNudgeToastController(),s=c.enter('a'),old=c.motivate(s,DAY,'old')!;
 c.motivate(s,DAY,'new');c.cancel(old);expect(c.snapshot()?.text).toBe('new');c.setNativeBusy(true);expect(c.snapshot()).toBeNull();
 expect(c.motivate(s,DAY,'blocked')).toBeNull();c.setNativeBusy(false);expect(c.snapshot()).toBeNull();
 let live=true;const source=c.capture(s,DAY,()=>live);
 c.reward(source,{eventKey:'blur',day:DAY,text:'+1초',savedDeltaSeconds:1});expect(c.snapshot()?.kind).toBe('reward');
 live=false;c.discardInvalidSource();expect(c.snapshot()).toBeNull();
});
