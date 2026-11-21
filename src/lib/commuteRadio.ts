import {State} from 'ts-fsrs';
import {canStudyWord,dayEnd,getDay,type RoutineData,type Word} from './routineModel';
import type {JapaneseNote} from './japaneseDeck';
import type {StudyAudioKind} from './studyAudio';

/**
 * 일본어 통근 라디오 1단계 (BL-77, 대표님 결정 #53 A, Vera 검토 그대로).
 * 오늘 복습 카드의 일본어 녹음을 단어 → 예문 순서로 이어 튼다. 새 카드는 넣지 않는다(모르는 단어는 들어도 소용없을 수 있음).
 * 한국어 음성·잠금 화면 버튼은 없다(2단계에서 정함). 새 녹음 없음, 0원. 기록·보상과 섞지 않는다(아무것도 저장하지 않음).
 * 공부 타이머가 도는 동안에는 켜지 않는다: 집중 소리와 겹치지 않게(Felix 리뷰 지점). 라디오 중에 타이머를 켜면 라디오가 멈춘다.
 */
export type RadioStep={wordId:string;noteId:string;kind:StudyAudioKind;front:string;wordMeaning?:string;sentence?:string;sentenceMeaning?:string};
export type RadioContent='both'|'word'|'sentence';
export const RADIO_CONTENTS:readonly RadioContent[]=['both','word','sentence'];
export const RADIO_CONTENT_LABEL:Record<RadioContent,string>={both:'단어 + 예문',word:'단어만',sentence:'예문만'};
/** 녹음 사이 쉼(대표님 결정: 단어 뒤 예문 간격 0.2초). */
export const RADIO_GAP_MS=200;

/** 오늘 들을 카드. 하루가 계획됐으면 그날 복습 목록(이미 푼 카드도 남음), 아니면 지금 기한이 된 복습 카드. */
export function radioTodayWords(data:RoutineData,key:string):Word[]{
 const byId=new Map(data.words.map(w=>[w.id,w])),planned=getDay(data,key).plan?.reviewIds;
 return planned
  ?planned.map(id=>byId.get(id)).filter((w):w is Word=>!!w)
  :data.words.filter(w=>w.card.state!==State.New&&new Date(w.card.due)<dayEnd(key)).sort((a,b)=>a.card.due.localeCompare(b.card.due));
}

/**
 * 카드 목록 → 듣는 순서(단어 → 예문). 켜진 덱의 공부할 수 있는 카드만, 같은 노트는 한 번만.
 * excluded: '음성이 이상해요'로 거른 노트(#JHKTB). limit: 넣을 카드(노트) 수의 위.
 */
export function radioSteps(data:RoutineData,key:string,cards:readonly Word[],content:RadioContent='both',excluded:ReadonlySet<string>=new Set(),limit=Infinity):RadioStep[]{
 const active=new Set(data.decks.filter(d=>d.active).map(d=>d.id));
 const seen=new Set<string>(),steps:RadioStep[]=[];let count=0;
 for(const w of cards){
  if(count>=limit)break;
  if(!active.has(w.deckId)||!canStudyWord(w,key)||!w.fields)continue;
  const noteId=w.fields.ID;if(seen.has(noteId)||excluded.has(noteId))continue;seen.add(noteId);
  const text={wordMeaning:w.fields.Word_Meaning,sentence:w.fields.Sentence,sentenceMeaning:w.fields.Sentence_Meaning};
  const before=steps.length;
  if(content!=='sentence'&&w.fields.Word_Audio)steps.push({wordId:w.id,noteId,kind:'word',front:w.fields.Word,...text});
  if(content!=='word'&&w.fields.Sentence_Audio)steps.push({wordId:w.id,noteId,kind:'sentence',front:w.fields.Word,...text});
  if(steps.length>before)count++;
 }
 return steps;
}

/** 오늘 들을 순서(기본 덱 "오늘 단어"). */
export function radioQueue(data:RoutineData,key:string,content:RadioContent='both',excluded:ReadonlySet<string>=new Set()):RadioStep[]{
 return radioSteps(data,key,radioTodayWords(data,key),content,excluded);
}

/** 공부 타이머가 집중 중이면 켜지 않는다(집중 소리와 겹침). 휴식·멈춤·없음이면 켤 수 있다. */
export const radioCanStart=(data:RoutineData)=>!(data.bookTimer&&data.bookTimer.phase==='focus');

/** 학습 홈 단어 칸의 한 줄. 들을 카드가 없으면 줄을 숨긴다. */
export function radioHomeLine(data:RoutineData,key:string,excluded:ReadonlySet<string>=new Set()):string|null{
 const cards=new Set(radioQueue(data,key,'both',excluded).map(s=>s.noteId)).size;
 return cards?`듣기 · 오늘 복습 ${cards}장`:null;
}

/** 플레이어가 녹음을 찾을 노트(순서의 noteId → 카드의 fields). */
export function radioNotes(data:RoutineData,steps:readonly RadioStep[]):Map<string,JapaneseNote>{
 const byId=new Map(data.words.map(w=>[w.id,w])),notes=new Map<string,JapaneseNote>();
 for(const s of steps){const f=byId.get(s.wordId)?.fields;if(f&&!notes.has(s.noteId))notes.set(s.noteId,f);}
 return notes;
}
