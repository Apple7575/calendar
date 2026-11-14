import fs from 'fs';
import path from 'path';
import n2 from '../../assets/decks/n2-vocabulary.json';
import old from '../../assets/japanese-quiz/q-01.json';
import pack from '../../assets/japanese-quiz/n2-100.json';
import radio from '../../assets/radio/n2-programs.json';
import {QUIZ_QUESTIONS,pickQuiz,recordQuizAnswer} from '../lib/japaneseQuiz';
import {longRadioPrograms,EP01_PROGRAM} from '../lib/longRadio';
import {emptyData} from '../lib/routineModel';

jest.mock('../lib/supabase',()=>({supabase:{}}));

test('100 new N2 questions have distinct choices, explanations and real N2 note links; original 30 remain intact',()=>{
 expect(pack.questions).toHaveLength(100);
 expect(pack.questions.filter(q=>q.type==='meaning')).toHaveLength(50);
 const notes=new Map(n2.notes.map(n=>[n.ID,n]));
 for(const q of pack.questions){
  expect(notes.get(q.wordId)?.Word).toBe(q.word);
  expect(q.note.length).toBeGreaterThan(20);
  expect(new Set(q.choices).size).toBe(4);
  expect(q.choices.filter(c=>c===q.answer)).toHaveLength(1);
  if(q.type==='blank'){expect(q.sentence.split('（　　）')).toHaveLength(2);expect(q.target).toBe(q.answer);}
  else expect(q.sentence.split(q.target)).toHaveLength(2);
 }
 expect(QUIZ_QUESTIONS).toHaveLength(130);
 expect(QUIZ_QUESTIONS.slice(0,30)).toEqual(old.questions);
 expect(new Set(QUIZ_QUESTIONS.map(q=>q.id)).size).toBe(130);
 const examples=new Set(n2.notes.map(n=>n.Sentence));
 for(const q of pack.questions)expect(examples.has(q.sentence.replace('（　　）',q.target))).toBe(false);
});

test('N2 can be selected, completed and not reissued on the same day without altering other data',()=>{
 const now=new Date('2026-11-10T12:00:00+09:00'),before=emptyData();
 let d=before;
 for(let i=0;i<20;i++){
  const qs=pickQuiz(d,now,5,'N2');expect(qs).toHaveLength(5);
  for(const q of qs){expect(q.level).toBe('N2');d=recordQuizAnswer(d,q.id,q.answer,now);}
 }
 expect(pickQuiz(d,now,5,'N2')).toHaveLength(0);
 expect(new Set(d.japaneseQuizAnswers!.map(a=>a.id)).size).toBe(100);
 const {japaneseQuizAnswers:_,...rest}=d;expect(rest).toEqual(before);
 expect(pickQuiz(d,now,5,'N3')).toHaveLength(5);
});

test('10 original radio programs are reachable alongside the existing program, and every segment has real bundled audio',()=>{
 expect(radio.programs).toHaveLength(10);
 expect(longRadioPrograms().filter((p:{lang?:string})=>p.lang!=="en")).toHaveLength(11); // 영어 15편은 enRadio.test에서 센다
 expect(longRadioPrograms()[0]).toBe(EP01_PROGRAM);
 const map=fs.readFileSync(path.join(__dirname,'../../assets/radio/n2RadioAudio.ts'),'utf8');
 for(const p of radio.programs){
  expect(p.sentences.length).toBeGreaterThanOrEqual(12);
  expect(p.sentences.map(s=>s.ja).join('').length).toBeGreaterThan(1100);
  const ids=new Set(p.sentences.map(s=>s.id));
  for(const w of p.words)expect(ids.has(w.firstSentence)).toBe(true);
  for(const s of p.sentences){
   expect(s.ja&&s.ko).toBeTruthy();
   const match=map.split('\n').find(l=>l.includes('"'+s.audio+'"'))?.match(/require\("\.\/(.*?)"\)/);
   expect(match).toBeTruthy();
   expect(fs.statSync(path.join(__dirname,'../../assets/radio',match![1])).size).toBeGreaterThan(1000);
  }
 }
});
