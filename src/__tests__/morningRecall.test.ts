import {emptyData} from '../lib/routineModel';
import {normalizeHandwriting,type HandwritingReceipt} from '../lib/handwriting';
import {normalizeRecallText,validateRecallQuestions as serverValidate} from '../../supabase/functions/_shared/recall';
import {localRecallQuestions,recallWords,morningRecallInput,morningRecallQuestions,MORNING_RECALL_AI_DEFAULT,validateRecallQuestions} from '../lib/morningRecall';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/** BL-96: yesterday's handwriting lines become three morning questions. No paid call here; AI is off by default. */
const now=new Date('2026-11-10T08:00:00+09:00');
const rec=(id:string,day:string,subject:string,lines:string[]):HandwritingReceipt=>({id,imageHash:id,subject,at:`${day}T20:00:00+09:00`,day,lines,languages:['ko'],units:0,duplicateUnits:0,minutes:0,policyVersion:1});
const data=(...r:HandwritingReceipt[])=>({...emptyData(),handwritingReceipts:r});
const L=['적분은 넓이를 구하는 계산','부분적분은 순서가 중요하다','치환하면 범위도 바뀐다','로그의 미분은 역수이다'];

describe('morningRecallInput',()=>{
 it('is on (decision #83) and takes only yesterday',()=>{
  expect(MORNING_RECALL_AI_DEFAULT).toBe(true);
  const d=data(rec('a','2026-11-09','수학',L),rec('b','2026-11-08','영어',['old line here']));
  expect(morningRecallInput(d,now)).toEqual({day:'2026-11-09',subject:'수학',lines:L});
 });
 it('counts before 4am as the previous routine day',()=>{
  const d=data(rec('a','2026-11-09','수학',L));
  expect(morningRecallInput(d,new Date('2026-11-10T02:00:00+09:00'))).toBeNull();
 });
 it('returns null with nothing, and skips blank lines',()=>{
  expect(morningRecallInput(data(),now)).toBeNull();
  expect(morningRecallInput(data(rec('a','2026-11-09','수학',['  ','']) ),now)).toBeNull();
 });
 it('keeps one subject (the latest) and respects the subject filter',()=>{
  const d=data(rec('a','2026-11-09','수학',['수학 줄 하나']),rec('b','2026-11-09','영어',['english line one']));
  expect(morningRecallInput(d,now)!.subject).toBe('영어');
  expect(morningRecallInput(d,now,'수학')!.lines).toEqual(['수학 줄 하나']);
 });
 it('caps total letters at 16000',()=>{
  const big='가'.repeat(2000);
  const out=morningRecallInput(data(rec('a','2026-11-09','수학',Array(10).fill(big))),now)!;
  expect(out.lines.join('').length).toBeLessThanOrEqual(16000);
  expect(out.lines.length).toBe(8);
 });
 it('does not change the data it reads',()=>{
  const d=data(rec('a','2026-11-09','수학',L)),before=JSON.stringify(d);
  morningRecallInput(d,now);expect(JSON.stringify(d)).toBe(before);
 });
});

describe('validateRecallQuestions',()=>{
 const ok={questions:[{q:'적분은 무엇을 구하나?',answer:'넓이',lineIndex:0},{q:'부분적분에서 중요한 것은?',answer:'순서',lineIndex:1},{q:'치환하면 무엇도 바뀌나?',answer:'범위',lineIndex:2}]};
 it('accepts three questions whose answers are in their source line',()=>{expect(validateRecallQuestions(ok,L)).toHaveLength(3);});
 it('rejects an answer that is not in the line (a new fact)',()=>{
  const q={questions:[...ok.questions.slice(0,2),{q:'?',answer:'지수',lineIndex:2}]};
  expect(()=>validateRecallQuestions(q,L)).toThrow();
 });
 it('rejects a question that already shows its answer',()=>{
  const q={questions:[...ok.questions.slice(0,2),{q:'치환하면 범위도 바뀌나?',answer:'범위',lineIndex:2}]};
  expect(()=>validateRecallQuestions(q,L)).toThrow();
 });
 it('is the same check the server runs',()=>{expect(validateRecallQuestions).toBe(serverValidate);});
 it('reads text the same way as the handwriting check',()=>{
  for(const s of ['Ａ１ b-c','적분 은!','微分は 計算。'])expect(normalizeRecallText(s)).toBe(normalizeHandwriting(s));
 });
 it('rejects wrong count, bad index and junk',()=>{
  expect(()=>validateRecallQuestions({questions:ok.questions.slice(0,2)},L)).toThrow();
  expect(()=>validateRecallQuestions({questions:[...ok.questions.slice(0,2),{q:'q',answer:'넓이',lineIndex:9}]},L)).toThrow();
  expect(()=>validateRecallQuestions(null,L)).toThrow();
  expect(()=>validateRecallQuestions({questions:[1,2,3]},L)).toThrow();
 });
});

describe('local questions (no AI, no cost)',()=>{
 it('blanks the longest word and keeps the answer in the line',()=>{
  const qs=localRecallQuestions(L);
  expect(qs).toHaveLength(3);
  for(const x of qs){expect(L[x.lineIndex]).toContain(x.answer);expect(x.q).toContain('＿＿＿＿');expect(x.q).not.toContain(x.answer);}
  expect(new Set(qs.map(x=>x.lineIndex)).size).toBe(3);
 });
 it('gives fewer when the notes are short',()=>{expect(localRecallQuestions(['한 줄짜리 짧은 글'])).toHaveLength(1);expect(localRecallQuestions(['하나'])).toEqual([]);});
 it('uses a good AI result, otherwise falls back to local',()=>{
  const input={day:'2026-11-09',subject:'수학',lines:L};
  const ai={questions:[{q:'a?',answer:'넓이',lineIndex:0},{q:'b?',answer:'순서',lineIndex:1},{q:'c?',answer:'범위',lineIndex:2}]};
  expect(morningRecallQuestions(input,ai)[0].q).toBe('a?');
  expect(morningRecallQuestions(input,{questions:[]})).toEqual(localRecallQuestions(L));
  expect(morningRecallQuestions(input)).toEqual(localRecallQuestions(L));
 });
 it('masks every copy of the word in the line, not only the first',()=>{
  const qs=localRecallQuestions(['미분은 미분계수를 구하는 일이다 미분','치환 적분']);
  const a=qs.find(x=>x.lineIndex===0)!;
  expect(a.q).not.toContain(a.answer);
  expect(qs.every(x=>!x.q.includes(x.answer))).toBe(true);
 });
 it('makes questions from Japanese lines that have no spaces',()=>{
  const J=['微分は接線の傾きを求める計算','積分は面積を求める計算','コンピュータは電気で動く装置'];
  const qs=localRecallQuestions(J);
  expect(qs).toHaveLength(3);
  for(const x of qs){expect(J[x.lineIndex]).toContain(x.answer);expect(x.q).toContain('＿＿＿＿');expect(x.q).not.toContain(x.answer);}
  expect(recallWords('微分は接線の傾きを求める計算')).toEqual(['微分','接線','計算']);
  expect(recallWords('コンピュータは電気で動く装置')).toEqual(['コンピュータ','電気','装置']);
  expect(recallWords('それは')).toEqual([]);
 });
 it('keeps Korean and English splitting as before',()=>{
  expect(recallWords('적분은 넓이를 구하는 계산')).toEqual(['적분은','넓이를','구하는','계산']);
  expect(recallWords('Integrals measure area, nicely.')).toEqual(['Integrals','measure','area','nicely']);
 });
});
