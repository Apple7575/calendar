import {State} from 'ts-fsrs';
import {LAPSE_MIN,lapseCount} from './lapseWords';
import type {RoutineData,Word} from './routineModel';
import {ep01Script} from '../../assets/radio/ep01Script';

/**
 * BL-124: 일본어 긴 라디오 (앱 쪽). 통근 라디오(BL-77)가 "복습 카드 녹음을 이어 튼다"면, 이쪽은
 * 문장별 음성 파일이 이어지는 긴 글 하나를 튼다. 듣기 전에 어려운 단어를 예습하고, 글은 보고 싶을 때만 본다.
 * 아무것도 저장하지 않는다: 기록·보상·돈·스크린타임과 섞지 않는다. 새 녹음·유료 호출 없음.
 */
export type LongSentence={id:string|number;ja:string;reading?:string;ko?:string;/** 문장 음성 파일 키. 아직 없으면 비워 둔다(가짜 소리로 시험). */audio?:string};
export type LongWord={word:string;reading:string;meaning:string};
/** words: 글에서 미리 뽑아 둔 낯선 단어(없어도 됨). 덱에 있는 단어 중 글에 나오는 것은 words에 없어도 자동으로 후보가 된다. */
export type LongProgram={id:string;title:string;/** 일본어 제목 등 작은 글씨 */subtitle?:string;words?:LongWord[];sentences:LongSentence[]};
/** 예습 목록 최대 개수: 듣기 전에 오래 외우지 않게. */
export const PREVIEW_MAX=8;
/** why: weak = 많이 틀린 단어(기준은 '자주 틀린 단어' 목록과 같은 LAPSE_MIN), new = 아직 안 배운 단어. sentence: 이 단어가 나오는 첫 문장의 자리(시트의 "이 이야기에서"). */
export type PreviewWord=LongWord&{why:'new'|'weak';lapses:number;sentence:number};

/** 대본은 낱말 사이에 띄어쓰기가 있어서(朝の 散歩) 공백을 뺀 글에서 덱 단어를 찾는다. */
const squash=(t:string)=>t.replace(/\s+/g,'');
/** 안 배운 단어를 덱에서 글자로 찾을 때 한 글자 단어는 건너뛴다(우연히 맞는 일이 많아서). */
const MIN_NEW_LEN=2;

/**
 * 듣기 전에 볼 단어: 글 속 단어 중 ① 내가 많이 틀린 단어(덱 기록의 lapses) ② 아직 안 배운 단어(덱에서 새 카드이거나, 글이 미리 뽑아 둔 낯선 단어).
 * 이미 배워서 잘 아는 단어는 뺀다. 많이 틀린 쪽이 먼저(많이 틀린 순), 그다음 안 배운 단어(글에 나오는 순서). 최대 max개.
 * 덱 단어는 글에 그 모양 그대로 나올 때만 찾는다(活用形은 못 찾음: 대본이 words로 미리 뽑아 두면 된다).
 */
export function previewWords(data:RoutineData,program:LongProgram,max=PREVIEW_MAX):PreviewWord[]{
 const active=new Set(data.decks.filter(d=>d.active).map(d=>d.id)),lines=program.sentences.map(x=>squash(x.ja)),text=lines.join('\n');
 const where=(word:string)=>{const key=squash(word),at=text.indexOf(key);return at<0?null:{at,sentence:lines.findIndex(l=>l.includes(key))};};
 const candidates=new Map<string,LongWord>(),byWord=new Map<string,Word[]>();
 for(const item of program.words??[])candidates.set(item.word,item);
 for(const w of data.words){
  const f=w.fields;if(!f||!f.Word||!active.has(w.deckId))continue;
  byWord.set(f.Word,[...(byWord.get(f.Word)??[]),w]);
  if(!candidates.has(f.Word)&&where(f.Word)&&(lapseCount(w)>=LAPSE_MIN||(w.card.state===State.New&&squash(f.Word).length>=MIN_NEW_LEN)))candidates.set(f.Word,{word:f.Word,reading:f.Word_Reading,meaning:f.Word_Meaning});
 }
 const weak:(PreviewWord&{at:number})[]=[],fresh:(PreviewWord&{at:number})[]=[];
 for(const item of candidates.values()){
  const cards=byWord.get(item.word)??[],lapses=cards.reduce((m,w)=>Math.max(m,lapseCount(w)),0),pos=where(item.word),at=pos?.at??Infinity,sentence=Math.max(pos?.sentence??0,0);
  if(cards.length&&lapses>=LAPSE_MIN)weak.push({...item,why:'weak',lapses,sentence,at});
  else if(!cards.length||cards.every(w=>w.card.state===State.New))fresh.push({...item,why:'new',lapses:0,sentence,at});
 }
 weak.sort((x,y)=>y.lapses-x.lapses||x.at-y.at);fresh.sort((x,y)=>x.at-y.at);
 return [...weak,...fresh].slice(0,max).map(({at:_at,...w})=>w);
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
export const EP01_PROGRAM:LongProgram={id:ep01Script.id,title:ep01Script.titleKo,subtitle:`${ep01Script.title} · ${ep01Script.level}`,sentences:ep01Script.sentences};
/** 지금 들을 수 있는 프로그램. LONG_RADIO_FAKE를 켜면 시험용 가짜 소리만 나온다. */
export const longRadioPrograms=():LongProgram[]=>LONG_RADIO_FAKE?[SAMPLE_PROGRAM]:[EP01_PROGRAM];
