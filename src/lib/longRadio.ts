import {State} from 'ts-fsrs';
import {LAPSE_MIN,lapseCount} from './lapseWords';
import type {RoutineData,Word} from './routineModel';
import {ep01Script} from '../../assets/radio/ep01Script';
import n2Radio from '../../assets/radio/n2-programs.json';
import n2Sentences from '../../assets/radio/n2-sentences.json';
import n2Prep from '../../assets/radio/n2-prep-words.json';
import {n2SentenceAudio} from '../../assets/radio/n2SentenceAudio';
import {EN_PREP,EN_PROGRAMS,EN_ROWS} from './enRadio';

/**
 * BL-124: 일본어 긴 라디오 (앱 쪽). 통근 라디오(BL-77)가 "복습 카드 녹음을 이어 튼다"면, 이쪽은
 * 문장별 음성 파일이 이어지는 긴 글 하나를 튼다. 듣기 전에 어려운 단어를 예습하고, 글은 보고 싶을 때만 본다.
 * 아무것도 저장하지 않는다: 기록·보상·돈·스크린타임과 섞지 않는다. 새 녹음·유료 호출 없음.
 */
export type LongSentence={id:string|number;ja:string;reading?:string;ko?:string;/** 문장 음성 파일 키. 아직 없으면 비워 둔다(가짜 소리로 시험). */audio?:string;
 /** N2를 문장 단위로 나눴을 때만: 이 문장이 들어 있는 원래 구간(문단)의 id. */paragraph?:number};
export type LongWord={word:string;reading:string;meaning:string;/** 이 단어가 처음 나오는 문장의 id(시트의 "이 이야기에서") */firstSentence?:number|string};
/** words: 대본이 미리 뽑아 둔 단어(사전형·읽기·뜻·처음 나오는 문장). 이 목록 안에서만 예습 단어를 고른다. */
export type LongProgram={id:string;title:string;/** 원문 언어. 없으면 일본어. 영어 라디오는 'en'(원문은 LongSentence.ja 칸에 들어 있다). */lang?:'ja'|'en'|'ko';/** 난이도 표시(N2·B2·C1·C2) */level?:string;/** 표지 그림 키(RadioCovers). 없으면 id. 링크 라디오는 사용자가 고른 표지. */cover?:string;/** 링크 라디오가 들어간 프로그램(mine·n2·사용자 프로그램 id) */collection?:string;/** 링크 라디오(기기에서 만든 회차) */link?:boolean;/** 일본어 제목 등 작은 글씨 */subtitle?:string;unit?:'문장'|'구간';durationSeconds?:number;words?:LongWord[];sentences:LongSentence[]};
/** 예습 목록 최대 개수: 듣기 전에 오래 외우지 않게. */
export const PREVIEW_MAX=8;
/** why: weak = 많이 틀린 단어(기준은 '자주 틀린 단어' 목록과 같은 LAPSE_MIN), new = 아직 안 배운 단어. sentence: 이 단어가 나오는 첫 문장의 자리(시트의 "이 이야기에서"). */
export type PreviewWord=LongWord&{why:'new'|'weak';lapses:number;sentence:number};

/**
 * 듣기 전에 볼 단어. 판단은 덱에 있는 단어만 한다: 글이 뽑아 둔 단어(program.words, 사전형) 중 덱(켜진 덱)에 같은 단어가 있는 것만 본다.
 * 덱에 없는 단어는 뺀다(쉬운 말·문법 조각으로 8칸이 차지 않게). 그중 ① 많이 틀린 단어(lapses ≥ LAPSE_MIN)가 먼저(많이 틀린 순),
 * ② 그다음 아직 안 배운 단어(덱의 카드가 모두 새 카드)가 글에 나오는 순서로. 이미 잘 아는 단어는 뺀다. 최대 max개.
 * 활용형은 대본이 사전형과 firstSentence를 이미 정해 두어서 따로 찾지 않는다.
 */
export function previewWords(data:RoutineData,program:LongProgram,max=PREVIEW_MAX):PreviewWord[]{
 const active=new Set(data.decks.filter(d=>d.active).map(d=>d.id)),byWord=new Map<string,Word[]>();
 for(const w of data.words){const f=w.fields;if(f&&f.Word&&active.has(w.deckId))byWord.set(f.Word,[...(byWord.get(f.Word)??[]),w]);}
 const place=new Map(program.sentences.map((x,i)=>[String(x.id),i])),seen=new Set<string>(),weak:PreviewWord[]=[],fresh:PreviewWord[]=[];
 for(const item of program.words??[]){
  const cards=byWord.get(item.word);
  if(!cards||seen.has(item.word))continue;seen.add(item.word);
  const lapses=cards.reduce((m,w)=>Math.max(m,lapseCount(w)),0),sentence=place.get(String(item.firstSentence))??0,{firstSentence:_f,...word}=item;
  if(lapses>=LAPSE_MIN)weak.push({...word,why:'weak',lapses,sentence});
  else if(cards.every(w=>w.card.state===State.New))fresh.push({...word,why:'new',lapses:0,sentence});
 }
 weak.sort((x,y)=>y.lapses-x.lapses); // 같은 횟수는 글에 나오는 순서 그대로(안정 정렬)
 return [...weak,...fresh].slice(0,max);
}

/** 학습 홈 한 줄. 들을 프로그램이 없으면 줄을 숨긴다. */
export const longRadioHomeLine=(program:LongProgram|null):string|null=>program?`긴 라디오 · ${program.title}`:null;

/** 지금 문장의 자리(1부터)와 전체. */
export const longRadioPlace=(total:number,index:number)=>({place:total?Math.min(Math.max(index,0),total-1)+1:0,total});

/**
 * 시험용(가짜 소리). 진짜 문장 음성이 오기 전까지만 쓴다: 문장마다 소음 파일을 짧게 작게 튼다.
 * 진짜 음성(ep01)이 연결돼서 지금은 false. 다시 시험할 때만 true로.
 */
export const LONG_RADIO_FAKE=false;
export const FAKE_SENTENCE_MS=1800;
export const SAMPLE_PROGRAM:LongProgram={
 id:'sample-fake',title:'시험용 · 아침 통근 이야기',
 words:[{word:'通勤',reading:'つうきん',meaning:'통근'},{word:'混む',reading:'こむ',meaning:'붐비다'},{word:'貯まる',reading:'たまる',meaning:'모이다'},{word:'遅れる',reading:'おくれる',meaning:'늦다'}],
 sentences:[
  {id:'s1',ja:'毎朝、電車で通勤しています。',ko:'매일 아침 전철로 통근하고 있어요.'},
  {id:'s2',ja:'今日は電車がとても混んでいました。',ko:'오늘은 전철이 아주 붐볐어요.'},
  {id:'s3',ja:'少し遅れそうなので、先に連絡しました。',ko:'조금 늦을 것 같아서 먼저 연락했어요.'},
  {id:'s4',ja:'駅に着くと、雨が降り始めました。',ko:'역에 도착하자 비가 내리기 시작했어요.'},
  {id:'s5',ja:'コンビニで傘を買って、会社まで歩きました。',ko:'편의점에서 우산을 사서 회사까지 걸었어요.'},
 ],
};
/** 첫 편(ep01): 앱에 번들된 진짜 음성 51문장(약 4MB). 30분짜리는 내려받기로 나중에(Paul). */
export const EP01_PROGRAM:LongProgram={id:ep01Script.id,title:ep01Script.titleKo,subtitle:`${ep01Script.title} · ${ep01Script.level}`,words:ep01Script.words,sentences:ep01Script.sentences};
/** 지금 들을 수 있는 프로그램. LONG_RADIO_FAKE를 켜면 시험용 가짜 소리만 나온다. */
/** n2-sentences.json 한 줄: 검토된 한 문장(안정 id), 순서 n, 원래 구간 id, 문장 녹음 키("n2-01/s001"). */
export type N2SentenceRow={id:string;n:number;paragraph:number;ja:string;ko:string;audio:string};
/** 듣기 전 어려운 단어(n2-prep-words.json). sentenceId = 이 단어가 나오는 문장, surface = 그 문장 속 모양 그대로. */
export type PrepWord={id:string;word:string;reading:string;meaning:string;pos:string;surface:string;sentenceId:string;example:{ja:string;ko:string};audio:{word:string;example:string;sentence:string};note?:string};
// 영어 라디오의 문장·듣기 전 단어도 같은 조회표에 넣는다(회차 상세의 단어 펼치기가 그대로 쓰게).
const N2_ROWS:Record<string,N2SentenceRow[]>={...Object.fromEntries(n2Sentences.programs.map(p=>[p.id,p.sentences])),...EN_ROWS};
const N2_PREP={...(n2Prep.programs as Record<string,PrepWord[]>),...EN_PREP};
export const n2SentenceRows=(programId:string):N2SentenceRow[]=>N2_ROWS[programId]??[];
export const prepWordsFor=(programId:string):PrepWord[]=>N2_PREP[programId]??[];
export const n2SentenceById=(programId:string,id:string)=>n2SentenceRows(programId).find(row=>row.id===id);

/**
 * 한 문장 = 한 재생 단위. 문장 녹음(n2SentenceAudio)이 있으면 문장으로, 없으면 그 문장이 든 원래 구간 녹음으로 돌아간다.
 * 한 구간 안의 문장이 모두 녹음돼 있어야 그 구간을 문장으로 나눈다: 일부만 있으면 구간 녹음을 그대로 틀어 같은 소리가 두 번 나오지 않게.
 * 모든 구간이 나뉘면 단위는 '문장', 하나라도 구간이면 '구간'. 녹음이 하나도 없을 때(지금)는 예전과 똑같은 12구간.
 * 단어(words)의 firstSentence도 나뉜 문장 id로 옮기고, 듣기 전 어려운 단어를 덧붙인다(원문에서 단어를 고를 때 뜻이 채워지게).
 */
export function n2SentenceUnits(program:LongProgram,rows:readonly N2SentenceRow[],has:(key:string)=>boolean,prep:readonly PrepWord[]=[]):LongProgram{
 const byParagraph=new Map<string,N2SentenceRow[]>();
 for(const row of rows)byParagraph.set(String(row.paragraph),[...(byParagraph.get(String(row.paragraph))??[]),row]);
 const split=new Set<string>();
 for(const parent of program.sentences){const mine=byParagraph.get(String(parent.id));if(mine?.length&&mine.every(row=>has(row.audio)))split.add(String(parent.id));}
 const sentences:LongSentence[]=program.sentences.flatMap(parent=>split.has(String(parent.id))
  ?byParagraph.get(String(parent.id))!.map(row=>({id:row.id,ja:row.ja,ko:row.ko,audio:row.audio,paragraph:row.paragraph}))
  :[parent]);
 const at=(paragraph:number|string|undefined,word:string)=>{
  if(paragraph===undefined||!split.has(String(paragraph)))return paragraph;
  const mine=byParagraph.get(String(paragraph))!,stem=word.length>1?word.slice(0,-1):word;
  return (mine.find(row=>row.ja.includes(word))??mine.find(row=>row.ja.includes(stem))??mine[0]).id;
 };
 const words:LongWord[]=(program.words??[]).map(w=>({...w,firstSentence:at(w.firstSentence,w.word)}));
 const known=new Set(words.map(w=>w.word));
 for(const p of prep){
  const row=rows.find(r=>r.id===p.sentenceId);
  if(!row||known.has(p.word))continue;known.add(p.word);
  words.push({word:p.word,reading:p.reading,meaning:p.meaning,firstSentence:split.has(String(row.paragraph))?row.id:row.paragraph});
 }
 return {...program,unit:split.size===program.sentences.length&&split.size>0?'문장':'구간',words,sentences};
}
const hasSentenceClip=(key:string)=>Object.prototype.hasOwnProperty.call(n2SentenceAudio,key);
export const N2_PROGRAMS:LongProgram[]=n2Radio.programs.map(p=>n2SentenceUnits({...p,unit:'구간'},n2SentenceRows(p.id),hasSentenceClip,prepWordsFor(p.id)));
export const longRadioPrograms=():LongProgram[]=>LONG_RADIO_FAKE?[SAMPLE_PROGRAM]:[EP01_PROGRAM,...N2_PROGRAMS,...EN_PROGRAMS];
