// BL-69 (lead's decision #54 A, Diana v2): the reward after study is two pages, like Duolingo. Page one is what was earned,
// page two is the streak and, only while the timer waits for a choice, "keep studying?". The friend is big and may be cut.
import {rewardCardFit,rewardQuantityLine,rewardStage,rewardSecondPage} from '../lib/rewardTwoStep';

const read=(f:string)=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8') as string;

describe('the friend stage (Diana v2 numbers)',()=>{
 test('portrait 390x844: character 290 wide, picture 610, stage 300, card overlaps 28, head just under the dots',()=>{
  const s=rewardStage(390,844,1);
  expect(s.landscape).toBe(false);
  expect(s.characterWidth).toBe(290);
  expect(s.mascotSize).toBe(611);
  expect(s.stageHeight).toBe(300);
  expect(s.overlap).toBe(28);
  expect(s.mascotTop).toBe(Math.round(-0.355*611+4));
  // the character's centre (x 0.455 of the picture) sits in the middle of the screen
  expect(Math.abs(s.mascotLeft+0.455*s.mascotSize-195)).toBeLessThanOrEqual(1);
 });
 test('large text (1.6): character 220 and stage 120',()=>{
  const s=rewardStage(390,844,1.6);
  expect(s.characterWidth).toBe(220);
  expect(s.stageHeight).toBe(120);
 });
 test('a narrower phone keeps about 74% of the width',()=>{
  expect(rewardStage(320,640,1).characterWidth).toBe(238);
 });
 test('landscape 844x390: the friend fills the left 330 column, about 380 wide, cut at the left and the bottom',()=>{
  const s=rewardStage(844,390,1);
  expect(s.landscape).toBe(true);
  expect(s.columnWidth).toBe(330);
  expect(s.characterWidth).toBe(380);
  expect(s.mascotLeft).toBeLessThan(0);
  expect(s.mascotTop+0.835*s.mascotSize).toBeGreaterThan(390);
 });
});

describe('landscape fits without scrolling (June review: page one 38 over, page two 45 over at 369 high)',()=>{
 const roomy={padding:16,gap:8,amountLine:60};
 test('portrait keeps the sizes it had',()=>{
  expect(rewardCardFit(false)).toEqual({padding:16,gap:8,amountSize:52,amountLine:60,streakBesideWeek:false});
 });
 test('page one in landscape saves at least the 38 it was over (card padding, four gaps, the +N line)',()=>{
  const f=rewardCardFit(true);
  expect((roomy.padding-f.padding)*2+(roomy.gap-f.gap)*4+(roomy.amountLine-f.amountLine)).toBeGreaterThanOrEqual(38);
 });
 test('page two in landscape puts the streak beside the week and saves at least the 45 it was over',()=>{
  const f=rewardCardFit(true),streakRow=34;
  expect(f.streakBesideWeek).toBe(true);
  expect((roomy.padding-f.padding)*2+(roomy.gap-f.gap)*2+streakRow+f.gap).toBeGreaterThanOrEqual(45);
 });
 test('the screen uses these sizes',()=>{
  expect(read('features/routine/EarnedRewardScreen.tsx')).toContain('rewardCardFit(land)');
 });
});

describe('page two',()=>{
 test('asks "keep studying?" with both buttons only while the timer waits for a choice',()=>{
  expect(rewardSecondPage({asking:true})).toBe('choose');
  expect(rewardSecondPage({asking:false})).toBe('next');
 });
});

describe('the count line under +N (Diana v2 supplement: left out by mistake, back as one small line)',()=>{
 test('keeps the old labels and units',()=>{
  expect(rewardQuantityLine('speaking',120,false)).toBe('이번 적립 시간 · 인정 글자 120자');
  expect(rewardQuantityLine('reservation',1,false)).toBe('이번 적립 시간 · 지킨 예약 1번');
  expect(rewardQuantityLine('plan',3,false)).toBe('이번 적립 시간 · 저장한 계획 3개');
  expect(rewardQuantityLine('content',1,false)).toBe('이번 적립 시간 · 인증한 영상 1개');
  expect(rewardQuantityLine('handwriting',80,false)).toBe('이번 적립 시간 · 인정 필기 80자');
 });
 test('pending handwriting shows the count alone (no time earned yet)',()=>{
  expect(rewardQuantityLine('handwriting',80,true)).toBe('인정 필기 80자');
 });
 test('the first page always shows it, pending or not',()=>{
  const src=read('features/routine/EarnedRewardScreen.tsx');
  expect(src).toContain('{rewardQuantityLine(p.kind,p.quantity,pending)}');
 });
});

describe('the screen',()=>{
 const src=read('features/routine/EarnedRewardScreen.tsx');
 test('uses an explicit next button and no horizontal pager or swipe back',()=>{
  expect(src).not.toContain('pagingEnabled');
  expect(src).not.toContain('horizontal');
  expect(src).toContain('{page===0?');
  expect(src).toContain('label="다음"');
  expect(src).toContain('testID="reward-page-dots"');
 });
 test('the question, the lock line and the two choices appear together and only on the choosing page',()=>{
  expect(src).toContain("second==='choose'");
  expect(src).toContain('계속 공부할까요?');
  expect(src).toContain('고를 때까지 공부 시간은 멈춰요 · 지금은 앱이 잠겨 있어요');
  expect(src).toContain('label="계속 공부"');
  expect(src).toContain("label={'마치기'+(penaltyLabel(focusQuitPenalty(data))");
 });
 test('the friend sits behind the pages and never takes a tap, so cards and buttons stay on top',()=>{
  const friend=src.indexOf('testID="reward-friend-stage"'),pages=src.indexOf('testID="reward-current-stage"');
  expect(friend).toBeGreaterThan(0);
  expect(friend).toBeLessThan(pages);
  expect(src).toMatch(/testID="reward-friend-stage" pointerEvents="none"/);
 });
 test('money shows only when it is on; pending handwriting has no wallet lines',()=>{
  expect(src).toContain('p.cashEnabled&&!pending');
  expect(src).toContain('집중 시간 채우면 적립');
 });
 test('the choices still save the same way (only the look changed)',()=>{
  expect(src).toContain("startBookTimer(s,Crypto.randomUUID(),s.bookTimer.subject,Date.now(),focusRampStatus(s).required,'output')");
  expect(src).toContain("askNextStudy({...finishFocusRun(s),outputDraft:undefined},'ask-'+Date.now())");
 });
 test('only the active stage is mounted, so an offscreen stage cannot be read or pressed',()=>{
  expect(src).toContain('{page===0?');
  expect(src).toContain('testID="reward-page-earned"');
  expect(src).toContain('testID="reward-page-next"');
  expect(src).not.toContain('onMomentumScrollEnd');
 });
 test('the explicit next action announces the new stage without a scroll callback',()=>{
  expect(src).not.toContain('moving.current');
  expect(src).toContain('AccessibilityInfo.announceForAccessibility(`2장 중 ${n+1}번째`)');
 });
 test('stage transitions require no slide or animation completion',()=>{
  expect(src).not.toContain('pager.current');
  expect(src).not.toContain('Animated.timing');
  expect(src).toContain('setPage(n)');
 });
});
