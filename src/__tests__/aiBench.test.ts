// BL-38 AI 품질 시험대: 점수 계산과 시험 세트가 틀리지 않았는지(네트워크 없음).
const score=require('../../scripts/ai-bench/score.cjs');
const hwSet=require('../../scripts/ai-bench/handwriting-set.json');
const spSet=require('../../scripts/ai-bench/speaking-set.json');
const heSet=require('../../scripts/ai-bench/helper-set.json');
const reSet=require('../../scripts/ai-bench/report-set.json');

describe('ai-helper scoring (BL-42)',()=>{
 const find=(id:string)=>heSet.items.find((i:any)=>i.id===id);
 test('an event with the right date, time and title passes; a day off fails on date',()=>{
  const it=find('he-01');
  const ok={title:'치과 진료',date:'2026-11-10',startTime:'15:00',endTime:null,allDay:false,repeat:null,reminderMinutes:null};
  expect(score.scoreHelper(it,{result:ok}).pass).toBe(true);
  expect(score.scoreHelper(it,{result:{...ok,date:'2026-11-11'}}).misses).toEqual(['date']);
 });
 test('dictation needs the person named and nothing invented on an empty day',()=>{
  expect(score.scoreHelper(find('he-05'),{result:{mood:'😊',energy:4,sleepHours:7,gratitude:'커피',people:['민수'],content:'도서관에서 공부했어'}}).pass).toBe(true);
  expect(score.scoreHelper(find('he-06'),{result:{mood:'😐',energy:3,sleepHours:null,gratitude:null,people:[],content:''}}).misses).toEqual(['energy']);
 });
 test('logs need the right kinds and the number first',()=>{
  const it=find('he-08');
  expect(score.scoreHelper(it,{result:{logs:[{kind:'money',text:'12,000 점심 국밥'},{kind:'steps',text:'8500'},{kind:'meal',text:'국밥'}]}}).pass).toBe(true);
  expect(score.scoreHelper(it,{result:{logs:[{kind:'money',text:'점심 12000'},{kind:'steps',text:'8500'}]}}).misses).toEqual(['text:money']);
 });
 test('goal links must be exactly the goals that moved, and none on a rest day',()=>{
  expect(score.scoreHelper(find('he-09'),{result:{links:[{goalId:'g3',note:'듣기'},{goalId:'g1',note:'단어'}]}}).pass).toBe(true);
  expect(score.scoreHelper(find('he-10'),{result:{links:[{goalId:'g2',note:'휴식'}]}}).pass).toBe(false);
 });
 test('an error reply does not pass',()=>{
  expect(score.scoreHelper(find('he-01'),{error:'ai_error'})).toMatchObject({ok:false,pass:false});
 });
});

describe('ai-report scoring (BL-42): format only, numbers counted for a person to check',()=>{
 const it=reSet.items[0];
 test('three ## headings in Korean pass',()=>{
  expect(score.scoreReport(it,{content:'## 돌아보기\n9개를 끝냈어요.\n## 숫자\n12개 중 9개\n## 다음\n작게'}).pass).toBe(true);
 });
 test('two headings fail; a number not in the data is counted, not failed',()=>{
  expect(score.scoreReport(it,{content:'## 하나\n가\n## 둘\n나'}).pass).toBe(false);
  const r=score.scoreReport(it,{content:'## 가\n37개를 했어요\n## 나\n다\n## 라\n마'});
  expect(r).toMatchObject({pass:true,unknownNumbers:1});
 });
});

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

describe('BL-44: Japanese speaking scoring',()=>{
 const jaItem=spSet.items.find((i:any)=>i.id==='sp-15');
 const ja=(o:Partial<Record<string,unknown>>={})=>({good:'週末の出来事を話せました。',missed:'理由を一つ足すといいです。',followUp:'そのとき、どう感じましたか？',goodKo:'주말 일을 말했어요.',missedKo:'이유를 하나 더 말하면 좋아요.',followUpKo:'그때 어떤 기분이었나요?',relevant:jaItem.expect.relevant,repetitive:jaItem.expect.repetitive,...o});
 test('the six Japanese items are the ones the plan names',()=>{
  expect(spSet.items.filter((i:any)=>i.lang==='ja-JP').map((i:any)=>i.id)).toEqual(['sp-15','sp-16','sp-17','sp-18','sp-19','sp-20']);
 });
 test('Japanese lines with Korean explanations pass, and the Korean-only check is not used',()=>{
  const r=score.scoreSpeaking(jaItem,ja());
  expect(r).toMatchObject({jaReply:true,koExplain:true,pass:true});
  expect(r).not.toHaveProperty('koreanReply');
 });
 test('Korean inside a Japanese line fails jaReply; a reply written all in Korean fails it too',()=>{
  expect(score.scoreSpeaking(jaItem,ja({missed:'理由が 없어요。'})).jaReply).toBe(false);
  expect(score.scoreSpeaking(jaItem,ja({good:'잘했어요.',missed:'이유가 없어요.',followUp:'왜요?'})).jaReply).toBe(false);
 });
 test('a praise in kanji only is fine as long as the three lines have some kana between them',()=>{
  expect(score.scoreSpeaking(jaItem,ja({good:'完璧。'})).jaReply).toBe(true);
  expect(score.scoreSpeaking(jaItem,ja({good:'完璧。',missed:'無。',followUp:'理由？'})).jaReply).toBe(false);
 });
 test('every Korean line must have Hangul (koExplain)',()=>{
  for(const k of ['goodKo','missedKo','followUpKo'])expect(score.scoreSpeaking(jaItem,ja({[k]:'OK'})).koExplain).toBe(false);
  expect(score.scoreSpeaking(jaItem,ja({followUpKo:undefined})).ok).toBe(false);
 });
 test('a number in a Korean line, or a full-width one in Japanese, that the speaker never said fails',()=>{
  expect(score.scoreSpeaking(jaItem,ja({goodKo:'3시간 걸었어요.'})).noInventedNumbers).toBe(false);
  expect(score.scoreSpeaking(jaItem,ja({good:'３時間歩きました。'})).noInventedNumbers).toBe(false);
 });
 test('Korean items keep the old check and do not ask for Korean lines',()=>{
  const ko=spSet.items.find((i:any)=>i.id==='sp-06');
  const r=score.scoreSpeaking(ko,{good:'시간을 나눠 말했어요.',missed:'이유가 없어요.',followUp:'왜 그렇게 나눴나요?',relevant:true,repetitive:false});
  expect(r).toMatchObject({koreanReply:true,pass:true});
  expect(r).not.toHaveProperty('jaReply');
 });
});

describe('BL-73: English interview scoring',()=>{
 const enSet=require('../../scripts/ai-bench/english-set.json');
 const it0=enSet.items[0];
 const good={good:'측정 방법을 말했어요.',missed:'본인 몫을 나누지 않았어요.',followUp:'What did the agents write, and what did you write?',relevant:true,repetitive:false};
 test('three English items with both relevant values, inside the server limits',()=>{
  expect(enSet.items.map((i:any)=>i.id)).toEqual(['en-01','en-02','en-03']);
  expect(enSet.items.every((i:any)=>i.lang==='en-US'&&i.question.length<=300&&i.answer.length<=3010)).toBe(true);
  expect(new Set(enSet.items.map((i:any)=>i.expect.relevant))).toEqual(new Set([true,false]));
 });
 test('passes with Korean coaching and a short English follow-up, and keeps its length as a number',()=>{
  const r=score.scoreSpeaking(it0,good);
  expect(r).toMatchObject({pass:true,koCoach:true,enFollowUp:true,followUpFits:true,followUpChars:good.followUp.length});
  expect(r.koreanReply).toBeUndefined();
 });
 test('fails on English coaching, a Korean follow-up, or a follow-up over the server check of 150',()=>{
  expect(score.scoreSpeaking(it0,{...good,good:'You measured it well.'}).koCoach).toBe(false);
  expect(score.scoreSpeaking(it0,{...good,followUp:'누가 썼나요?'}).enFollowUp).toBe(false);
  expect(score.scoreSpeaking(it0,{...good,followUp:'Why '.repeat(38)+'?'})).toMatchObject({followUpFits:false,pass:false});
 });
});
