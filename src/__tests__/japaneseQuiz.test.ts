import {createEmptyCard} from 'ts-fsrs';
import {n3Deck} from '../lib/n3Deck';
import {emptyData,encodeCard,mergePublishedDeck,routineDay,type RoutineData} from '../lib/routineModel';
import {QUIZ_QUESTIONS,QUIZ_SIZE,pickOneQuestion,pickQuiz,quizChoiceState,recordQuizAnswer,quizToday,sentenceParts} from '../lib/japaneseQuiz';
import {openSavedData,validateRoutineData} from '../lib/safeLoad';

jest.mock('../lib/supabase',()=>({supabase:{}}));

/** BL-67 (design by Felix, questions by Haruka): sentence questions from our own sentences, 5 at a time, seen words first. */
const notes=new Map(n3Deck.notes.map(n=>[n.ID,n]));
const at=(day:string,time='12:00')=>new Date(`${day}T${time}:00+09:00`);
const base=():RoutineData=>mergePublishedDeck(emptyData(),n3Deck,at('2026-11-08'));
test('after a wrong pick the check mark is on the real answer, and the pick is only named as yours',()=>{
 expect(quizChoiceState('A','A',null)).toEqual({isAnswer:false,wrongPick:false});
 expect(quizChoiceState('B','A','B')).toEqual({isAnswer:false,wrongPick:true});
 expect(quizChoiceState('A','A','B')).toEqual({isAnswer:true,wrongPick:false});
 expect(quizChoiceState('C','A','B')).toEqual({isAnswer:false,wrongPick:false});
 expect(quizChoiceState('A','A','A')).toEqual({isAnswer:true,wrongPick:false});
});

/** Mark the cards of these questions as seen (reviewed at least once). */
function seen(d:RoutineData,ids:string[]):RoutineData{
 const words=new Set(ids.map(id=>QUIZ_QUESTIONS.find(q=>q.id===id)!.wordId));
 return {...d,words:d.words.map(w=>w.fields&&words.has(w.fields.ID)&&w.kind!=='sentence'?{...w,card:encodeCard({...createEmptyCard(at('2026-11-01')),reps:2})}:w)};
}

describe('the question file',()=>{
 test('30 questions, 15 of each kind, every word in the N3 deck',()=>{
  const n3=QUIZ_QUESTIONS.filter(q=>(q.level??'N3')==='N3');
  expect(n3).toHaveLength(30);
  expect(n3.filter(q=>q.type==='meaning')).toHaveLength(15);
  for(const q of n3){expect(notes.has(q.wordId)).toBe(true);expect(notes.get(q.wordId)!.Word).toBe(q.word);}
  expect(new Set(n3.map(q=>q.id)).size).toBe(30);
 });
 test('four different choices, the answer among them',()=>{
  for(const q of QUIZ_QUESTIONS){expect(new Set(q.choices).size).toBe(4);expect(q.choices).toContain(q.answer);}
 });
 test('a meaning question underlines a word that is in the sentence once; a blank question has one blank and its answer is the target',()=>{
  for(const q of QUIZ_QUESTIONS){
   if(q.type==='meaning')expect(q.sentence.split(q.target).length-1).toBe(1);
   else{expect(q.sentence.split('（　　）').length-1).toBe(1);expect(q.answer).toBe(q.target);}
  }
 });
 test('no sentence is a deck example, even with the blank filled (no textbook text)',()=>{
  const examples=new Set(n3Deck.notes.map(n=>n.Sentence));
  for(const q of QUIZ_QUESTIONS)expect(examples.has(q.type==='blank'?q.sentence.replace('（　　）',q.target):q.sentence)).toBe(false);
 });
});

test('five at a time; seen words come first, then words not seen yet',()=>{
 expect(QUIZ_SIZE).toBe(5);
 const ids=QUIZ_QUESTIONS.slice(20,23).map(q=>q.id);
 const picked=pickQuiz(seen(base(),ids),at('2026-11-09'));
 expect(picked).toHaveLength(5);
 expect(picked.slice(0,3).map(q=>q.id).sort()).toEqual([...ids].sort());
});

test('a seen word answered wrong comes back first next time; one answered right goes to the back',()=>{
 const [a,b,c]=QUIZ_QUESTIONS.slice(0,3).map(q=>q.id);
 let d=seen(base(),[a,b,c]);
 d=recordQuizAnswer(d,a,'x',at('2026-11-09'));                                     // wrong
 d=recordQuizAnswer(d,b,QUIZ_QUESTIONS.find(q=>q.id===b)!.answer,at('2026-11-09')); // right
 const next=pickQuiz(d,at('2026-11-10')).map(q=>q.id);
 expect(next[0]).toBe(a);
 expect(next[1]).toBe(c);
 expect(next.indexOf(b)===-1||next.indexOf(b)>1).toBe(true);
});

test('a question answered today is not asked again today',()=>{
 const id=QUIZ_QUESTIONS[0].id;
 let d=seen(base(),[id]);
 d=recordQuizAnswer(d,id,'x',at('2026-11-09'));
 expect(pickQuiz(d,at('2026-11-09','23:00')).map(q=>q.id)).not.toContain(id);
 expect(pickQuiz(d,at('2026-11-10','04:00')).map(q=>q.id)[0]).toBe(id);
});

test('the gate can take one question (Sophie #40)',()=>{
 const id=QUIZ_QUESTIONS[4].id;
 expect(pickOneQuestion(seen(base(),[id]),at('2026-11-09'))?.id).toBe(id);
});

test('an answer is kept with whether it was right; an unknown question is ignored',()=>{
 const q=QUIZ_QUESTIONS[0];
 const d=recordQuizAnswer(base(),q.id,q.answer,at('2026-11-09'));
 expect(d.japaneseQuizAnswers).toEqual([{id:q.id,day:'2026-11-09',at:at('2026-11-09').toISOString(),picked:q.answer,correct:true}]);
 expect(quizToday(d,at('2026-11-09'))).toEqual({answered:1,correct:1});
 const same=recordQuizAnswer(d,'nope','x',at('2026-11-09'));
 expect(same).toBe(d);
});

test('answers touch only japaneseQuizAnswers: cards, days and wallet stay the same; at most 500 are kept',()=>{
 const before=base(),q=QUIZ_QUESTIONS[0];
 let d=recordQuizAnswer(before,q.id,'x',at('2026-11-09'));
 const {japaneseQuizAnswers:_q,...rest}=d;
 expect(rest).toEqual(before);
 for(let i=0;i<510;i++)d=recordQuizAnswer(d,q.id,'x',new Date(at('2026-11-09').getTime()+i*1000));
 expect(d.japaneseQuizAnswers).toHaveLength(500);
});

test('saved answers pass the record check; one broken answer is set aside alone; an old record opens as it is',()=>{
 const q=QUIZ_QUESTIONS[0],d=recordQuizAnswer(recordQuizAnswer(base(),q.id,'x',at('2026-11-09')),q.id,q.answer,at('2026-11-10'));
 expect(()=>validateRoutineData(d)).not.toThrow();
 const broken={...d,japaneseQuizAnswers:[d.japaneseQuizAnswers![0],{id:1}]} as never as RoutineData;
 const opened=openSavedData(broken,at('2026-11-10'));
 expect((opened.setAside??[]).map(r=>r.where)).toEqual(['japaneseQuizAnswers[1]']);
 expect(opened.japaneseQuizAnswers).toHaveLength(1);
 const old=base();
 expect(openSavedData(old,at('2026-11-10'))).toBe(old);
 void routineDay;
});

test('after answering, a blank question shows the sentence with the answer filled in (Haruka)',()=>{
 const q=QUIZ_QUESTIONS.find(x=>x.type==='blank')!;
 const parts=sentenceParts(q,true);
 expect(parts.map(p=>p.text).join('')).toBe(q.sentence.replace('（　　）',q.target));
 expect(parts.filter(p=>p.mark).map(p=>p.text)).toEqual([q.target]);
 expect(sentenceParts(q,false).map(p=>p.text).join('')).toBe(q.sentence);
 const m=QUIZ_QUESTIONS.find(x=>x.type==='meaning')!;
 expect(sentenceParts(m,false).filter(p=>p.mark).map(p=>p.text)).toEqual([m.target]);
});
