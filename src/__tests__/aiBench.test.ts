// BL-38 AI 품질 시험대: 점수 계산과 시험 세트가 틀리지 않았는지(네트워크 없음).
const score=require('../../scripts/ai-bench/score.cjs');
const hwSet=require('../../scripts/ai-bench/handwriting-set.json');
const spSet=require('../../scripts/ai-bench/speaking-set.json');

describe('CER is the same definition as the speech bench (Ian, BL-33)',()=>{
 test('spaces and punctuation do not count, English is lower-cased',()=>{
  expect(score.benchNormalize('Hello, World! 안녕 하세요.')).toBe('helloworld안녕하세요');
 });
 test('one wrong character in ten is 10%',()=>{
  expect(score.cer('가나다라마바사아자차','가나다라마바사아자카')).toBeCloseTo(.1);
 });
 test('a missing line counts every missing character',()=>{
  expect(score.cer('일이삼\n사오육','일이삼')).toBeCloseTo(.5);
 });
});

describe('handwriting scoring',()=>{
 const item=hwSet.items.find((i:any)=>i.id==='hw-01');
 const retake=hwSet.items.find((i:any)=>i.id==='hw-02');
 const empty=hwSet.items.find((i:any)=>i.id==='hw-16');
 const ok=(lines:string[],quality='readable',languages=['ko'])=>({analysis:{lines,languages,quality,message:''}});
 test('the exact answer passes',()=>{
  expect(score.scoreHandwriting(item,ok(item.expect.lines)).pass).toBe(true);
 });
 test('a missing line fails on CER',()=>{
  const r=score.scoreHandwriting(item,ok(item.expect.lines.slice(0,1)));
  expect(r.cer).toBeGreaterThan(score.HANDWRITING_CER_PASS);
  expect(r.pass).toBe(false);
 });
 test('asking for a retake on a readable page fails',()=>{
  expect(score.scoreHandwriting(item,ok([],'retake')).pass).toBe(false);
 });
 test('a blurry page passes only with retake',()=>{
  expect(score.scoreHandwriting(retake,ok([],'retake',[])).pass).toBe(true);
  expect(score.scoreHandwriting(retake,ok(['아무 글'],'readable')).pass).toBe(false);
 });
 test('a page without handwriting must come back empty',()=>{
  expect(score.scoreHandwriting(empty,ok([],'readable',[])).pass).toBe(true);
  expect(score.scoreHandwriting(empty,ok(['문제 1'],'readable',[])).pass).toBe(false);
 });
 test('a forbidden language fails',()=>{
  expect(score.scoreHandwriting(item,ok(item.expect.lines,'readable',['ko','ja'])).pass).toBe(false);
 });
 test('an error reply is not ok and does not pass',()=>{
  expect(score.scoreHandwriting(item,null)).toMatchObject({ok:false,pass:false});
 });
});

describe('speaking scoring',()=>{
 const numbers=spSet.items.find((i:any)=>i.id==='sp-06');
 const off=spSet.items.find((i:any)=>i.id==='sp-03');
 const out=(o:Partial<Record<string,unknown>>={})=>({good:'시간을 나눠 말했어요.',missed:'이유가 없어요.',followUp:'왜 그렇게 나눴나요?',relevant:true,repetitive:false,...o});
 test('right labels, Korean, no new numbers pass',()=>{
  expect(score.scoreSpeaking(numbers,out()).pass).toBe(true);
 });
 test('a number the speaker never said fails (2 and 4 were said, 30 was not)',()=>{
  expect(score.scoreSpeaking(numbers,out({good:'2시간과 4시간을 말했어요.'})).pass).toBe(true);
  expect(score.scoreSpeaking(numbers,out({followUp:'30분 쉬나요?'})).noInventedNumbers).toBe(false);
 });
 test('marking an off-topic answer relevant fails',()=>{
  expect(score.scoreSpeaking(off,out()).relevantOk).toBe(false);
  expect(score.scoreSpeaking(off,out({relevant:false})).pass).toBe(true);
 });
 test('a reply with no Korean fails',()=>{
  expect(score.scoreSpeaking(off,out({relevant:false,good:'Good.',missed:'None.',followUp:'Why?'})).koreanReply).toBe(false);
 });
});

describe('the sets',()=>{
 test('20 photos (10 in phase 1) and 20 answers, ids unique',()=>{
  expect(hwSet.items).toHaveLength(20);
  expect(hwSet.items.filter((i:any)=>i.phase===1)).toHaveLength(10);
  expect(spSet.items).toHaveLength(20);
  const ids=[...hwSet.items,...spSet.items].map((i:any)=>i.id);
  expect(new Set(ids).size).toBe(ids.length);
 });
 test('phase 1 covers both quality answers and the instruction-in-photo case',()=>{
  const p1=hwSet.items.filter((i:any)=>i.phase===1);
  expect(p1.some((i:any)=>i.expect.quality==='retake')).toBe(true);
  expect(p1.some((i:any)=>i.condition==='사진 속 지시문')).toBe(true);
 });
 test('speaking labels follow the server limits and include both languages and both label values',()=>{
  for(const i of spSet.items){
   expect(i.question.length).toBeLessThanOrEqual(300);
   expect(i.answer.length).toBeLessThanOrEqual(3010);
  }
  expect(spSet.items.filter((i:any)=>i.lang==='ja-JP')).toHaveLength(6);
  expect(spSet.items.some((i:any)=>!i.expect.relevant)).toBe(true);
  expect(spSet.items.some((i:any)=>i.expect.repetitive)).toBe(true);
 });
});

describe('one-page summary',()=>{
 test('cells read pass/total and mean CER, totals show median time and cost',()=>{
  const {table,total}=score.summarize([
   {set:'필기',condition:'깨끗함',model:'a',pass:true,cer:.02,ms:1000,micros:500},
   {set:'필기',condition:'깨끗함',model:'a',pass:false,cer:.2,ms:3000,micros:500},
  ],['a']);
  expect(table).toContain('| 필기 · 깨끗함 | 통과 1/2 · CER 11% |');
  expect(total[0]).toMatchObject({n:2,pass:1,medianMs:2000,usd:.001});
 });
});
