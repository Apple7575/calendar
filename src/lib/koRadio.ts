// 한국어 라디오(대표님 11/20): 긴 라디오 안의 한국어 프로그램. 자기계발 6주제(번들 회차 + 새 회차 만들기)·오늘 뉴스·유튜브 링크.
// 이 파일은 순수 함수만 둔다(저장·네트워크는 koRadioStore.ts). 번들 회차의 꼴은 assets/radio/ko/README.md.
import type {LongProgram} from './longRadio';

export type KoSpeaker='하루'|'소라';
export const KO_TOPIC_IDS=['habit','book','dev','mind','money','creator'] as const;
export type KoTopicId=typeof KO_TOPIC_IDS[number];
/** 표지는 기존 라디오 그림을 돌려 쓴다(한국어 전용 그림은 나중에). */
export const KO_TOPICS:Record<KoTopicId,{title:string;description:string;cover:string}>={
 habit:{title:'습관·집중·시간 관리',description:'작은 습관과 집중, 하루 시간을 쓰는 법을 이야기해요.',cover:'n2-06'},
 book:{title:'책 한 권 이야기',description:'좋은 책 한 권의 핵심 생각을 두 사람이 풀어 들려줘요.',cover:'n2-03'},
 dev:{title:'개발자로 성장하기',description:'공부법, 코드 리뷰, 협업처럼 개발자로 크는 이야기를 들어요.',cover:'n2-01'},
 mind:{title:'마음 다루기',description:'불안하고 조급한 마음을 다루는 일상의 방법을 들어요.',cover:'n2-09'},
 money:{title:'돈과 경제 기본기',description:'예산, 저축, 금리 같은 기본기를 쉽게 들어요. 종목 추천은 하지 않아요.',cover:'n2-07'},
 creator:{title:'말하기·유튜버 성장',description:'말 잘하는 법과 영상을 꾸준히 올리는 법을 이야기해요.',cover:'n2-05'},
};
export const KO_NEWS_CATEGORIES=[{id:'it',title:'IT·AI'},{id:'economy',title:'경제·돈'},{id:'society',title:'사회·생활'},{id:'world',title:'세계'},{id:'work',title:'일하는 방식·트렌드'}] as const;
export type KoNewsCategory=typeof KO_NEWS_CATEGORIES[number]['id'];
export const KO_NEWS_DAILY=10;
export const KO_MINUTES=[15,5] as const;
export type KoMinutes=typeof KO_MINUTES[number];
export const KO_MINUTES_LABEL:Record<KoMinutes,string>={15:'15분',5:'5분'};
/** 다 들은 뒤 이만큼 지나면 만든 회차의 음성을 지운다(보관한 회차는 빼고). */
export const KO_KEEP_DAYS=7;
export const KO_TTS_BATCH=20;
/** 한국어 라디오 읽기 빠르기(공백 포함 글자/초, 대략). */
const KO_CHARS_PER_SECOND=5;

// ---- 번들 회차(다른 팀원이 assets/radio/ko-<주제>-NN/에 만들어 넣는다) ----
export type KoBundledLine={speaker:KoSpeaker;text:string;/** require('../ko-habit-01/s001.mp3') */audio:number};
export type KoBundledEpisode={id:string;topic:KoTopicId;n:number;title:string;summary:string[];lines:KoBundledLine[]};
/** Load the bundled audio references only when radio needs them. */
export const bundledKoEpisodes=():readonly KoBundledEpisode[]=>
 (require('../../assets/radio/ko/koRadioEpisodes') as typeof import('../../assets/radio/ko/koRadioEpisodes')).KO_BUNDLED_EPISODES;

// ---- 기기에서 만든 회차 ----
export type KoKind='topic'|'news'|'headline'|'link';
export type KoLine={id:string;speaker:KoSpeaker;text:string;/** 문서 폴더 기준 이름 ko-radio/<회차>/<문장>.mp3. 아직 없으면 비움. */audio?:string;/** 저장한 음성 크기(바이트) */bytes?:number};
export type KoSource={title:string;url:string;press?:string};
export type KoEpisode={
 id:string;kind:KoKind;topic?:KoTopicId;title:string;summary:string[];minutes:KoMinutes;lines:KoLine[];
 /** 뉴스: 다룬 기사 링크('자세히'에서만 보임, 읽지 않음) */sources:KoSource[];
 /** 링크: 원래 영상 */sourceUrl?:string;sourceTitle?:string;
 createdAt:number;
 /** making=음성 만드는 중(앱이 꺼졌으면 다시 이어 만듦), ready=다 됨, failed=멈춤(다시 만들기) */
 status:'making'|'ready'|'failed';
 /** 보관: 다 들어도 지우지 않는다 */keep:boolean;
};
/** 지운 회차도 제목·요약은 남겨 새 회차가 같은 이야기를 되풀이하지 않게 한다. key=주제 id·news·link */
export type KoHistory={key:string;title:string;summary:string;at:number};
export const KO_HISTORY_MAX=80;

let seq=0;
export const newKoId=(prefix:string)=>`${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;
const pad=(n:number)=>String(n).padStart(3,'0');
const str=(v:unknown,max:number)=>typeof v==='string'?v.replace(/\s+/g,' ').trim().slice(0,max):'';

/** 한국어 글을 문장마다 나눈다(. ? ! 뒤 띄어쓰기·줄바꿈). 서버 splitKoSentences와 같은 규칙. */
export function splitKoSentences(text:string):string[]{
 return text.split(/\n+/).flatMap(part=>part.replace(/([.?!。？！]+["'”’)]*)\s+/g,'$1\n').split('\n')).map(s=>s.trim()).filter(Boolean);
}
/** 서버 응답 → 회차. 서버가 이미 정리하지만 앱에서도 한 번 더(한 줄 = 한 문장, 빈 줄 빼기). */
export function normalizeKoScript(raw:unknown):{title:string;summary:string[];lines:KoLine[];sources:KoSource[];minutes:KoMinutes}{
 const r=(raw??{}) as {title?:unknown;summary?:unknown;lines?:unknown;sources?:unknown;minutes?:unknown};
 const lines:KoLine[]=[];
 for(const item of Array.isArray(r.lines)?r.lines:[]){
  const x=(item??{}) as {speaker?:unknown;text?:unknown};
  const speaker:KoSpeaker=x.speaker==='소라'?'소라':'하루';
  for(const text of splitKoSentences(typeof x.text==='string'?x.text:''))lines.push({id:newKoId('l'),speaker,text:text.slice(0,200)});
 }
 if(lines.length<3)throw new Error('대본을 만들지 못했어요. 다시 시도해 주세요.');
 const sources=(Array.isArray(r.sources)?r.sources:[]).map(s=>{const x=(s??{}) as {title?:unknown;url?:unknown;press?:unknown};return {title:str(x.title,120),url:str(x.url,500),press:str(x.press,30)||undefined}})
  .filter(s=>s.title&&/^https:\/\//.test(s.url)).slice(0,12);
 const summary=(Array.isArray(r.summary)?r.summary:[]).map(v=>str(v,60)).filter(Boolean).slice(0,8);
 return {title:str(r.title,40)||'새 회차',summary,lines,sources,minutes:Number(r.minutes)===5?5:15};
}

// ---- 음성 파일 이름(링크 라디오와 같은 방식: 문서 폴더 기준 이름만 저장) ----
export const KO_AUDIO_DIR='ko-radio/';
export const safeKoName=(id:string)=>id.replace(/[^\w-]/g,'_');
export const koAudioPath=(episodeId:string,lineId:string)=>`${KO_AUDIO_DIR}${safeKoName(episodeId)}/${safeKoName(lineId)}.mp3`;
export const isKoAudio=(audio:string|undefined):audio is string=>!!audio&&audio.startsWith(KO_AUDIO_DIR);
export const koAudioUri=(audio:string|undefined,documentDirectory:string|null|undefined)=>isKoAudio(audio)&&documentDirectory?`${documentDirectory}${audio}`:null;
/** base64 글자 수 → 바이트 */
export const base64Bytes=(b64:string)=>Math.max(0,Math.floor(b64.length*3/4)-(b64.endsWith('==')?2:b64.endsWith('=')?1:0));
export const linesNeedingKoAudio=(lines:readonly KoLine[])=>lines.map((l,i)=>l.audio?-1:i).filter(i=>i>=0);
export const episodeBytes=(ep:KoEpisode)=>ep.lines.reduce((n,l)=>n+(l.audio?l.bytes??0:0),0);
export const totalKoBytes=(eps:readonly KoEpisode[])=>eps.reduce((n,e)=>n+episodeBytes(e),0);
export const formatMB=(bytes:number)=>`${(bytes/1048576).toFixed(bytes>=10*1048576?0:1)}MB`;

// ---- 긴 라디오 플레이어 꼴로 ----
export const koCollectionId=(kind:KoKind,topic?:KoTopicId)=>kind==='topic'?`ko-${topic??'habit'}`:kind==='link'?'ko-link':'ko-news';
const seconds=(texts:string[])=>Math.round(texts.reduce((n,t)=>n+t.length,0)/KO_CHARS_PER_SECOND);
export const koBundledAudioKey=(id:string,n:number)=>`${id}/s${pad(n)}`;
export function koBundledProgram(ep:KoBundledEpisode):LongProgram{
 const sentences=ep.lines.map((l,i)=>({id:`${ep.id}.s${pad(i+1)}`,ja:l.text,audio:koBundledAudioKey(ep.id,i+1)}));
 return {id:ep.id,title:ep.title,subtitle:KO_TOPICS[ep.topic]?.title,lang:'ko',level:'한국어',unit:'문장',cover:KO_TOPICS[ep.topic]?.cover,collection:`ko-${ep.topic}`,durationSeconds:seconds(ep.lines.map(l=>l.text)),words:[],sentences};
}
/** 번들 음성 조회표: "ko-habit-01/s001" → require 숫자. */
export const koBundledAudio=(eps:readonly KoBundledEpisode[]):Record<string,number>=>Object.fromEntries(eps.flatMap(ep=>ep.lines.map((l,i)=>[koBundledAudioKey(ep.id,i+1),l.audio])));
export const koKindLabel=(ep:Pick<KoEpisode,'kind'|'topic'>)=>ep.kind==='news'?'오늘 뉴스':ep.kind==='headline'?'헤드라인':ep.kind==='link'?'영상으로 만든 라디오':KO_TOPICS[ep.topic??'habit'].title;
const NEWS_COVER='n2-08',LINK_COVER='n2-04';
export const koCover=(ep:Pick<KoEpisode,'kind'|'topic'>)=>ep.kind==='topic'?KO_TOPICS[ep.topic??'habit'].cover:ep.kind==='link'?LINK_COVER:NEWS_COVER;
/** 음성이 있는 문장만 넣는다(다 만든 회차만 목록에 나온다). */
export function koEpisodeProgram(ep:KoEpisode):LongProgram{
 const sentences=ep.lines.filter(l=>l.audio).map(l=>({id:l.id,ja:l.text,audio:l.audio}));
 return {id:ep.id,title:ep.title,subtitle:koKindLabel(ep),lang:'ko',level:'한국어',unit:'문장',cover:koCover(ep),collection:koCollectionId(ep.kind,ep.topic),durationSeconds:seconds(sentences.map(s=>s.ja)),words:[],sentences};
}
export const KO_COLLECTIONS:{id:string;title:string;description:string;cover:string}[]=[
 {id:'ko-news',title:'오늘 뉴스',description:'오늘 소식을 쉬운 말로 풀어 들려줘요. 하루 10번까지 만들 수 있어요.',cover:NEWS_COVER},
 ...KO_TOPIC_IDS.map(id=>({id:`ko-${id}`,title:KO_TOPICS[id].title,description:KO_TOPICS[id].description,cover:KO_TOPICS[id].cover})),
 {id:'ko-link',title:'영상으로 만든 라디오',description:'본 유튜브 영상을 한국어 라디오로 다시 들어요.',cover:LINK_COVER},
];
export const koTopicOf=(collectionId:string):KoTopicId|null=>{const t=collectionId.replace(/^ko-/,'');return (KO_TOPIC_IDS as readonly string[]).includes(t)?t as KoTopicId:null};

// ---- 새 회차가 겹치지 않게 ----
/** 이 주제에서 이미 있는 회차(번들·만든 것·지운 기록)의 "제목 — 요약 첫 줄", 최근 것 먼저, 최대 40개. */
export function avoidListFor(key:string,bundled:readonly KoBundledEpisode[],episodes:readonly KoEpisode[],history:readonly KoHistory[]):string[]{
 const keyOf=(e:KoEpisode)=>e.kind==='topic'?e.topic??'':e.kind==='link'?'link':'news';
 const items=[
  ...episodes.filter(e=>keyOf(e)===key).map(e=>({at:e.createdAt,text:`${e.title}${e.summary[0]?` — ${e.summary[0]}`:''}`})),
  ...history.filter(h=>h.key===key).map(h=>({at:h.at,text:`${h.title}${h.summary?` — ${h.summary}`:''}`})),
 ].sort((a,b)=>b.at-a.at).map(x=>x.text);
 const fixed=bundled.filter(b=>b.topic===key).map(b=>`${b.title}${b.summary[0]?` — ${b.summary[0]}`:''}`);
 return [...new Set([...items,...fixed])].map(t=>t.slice(0,120)).slice(0,40);
}
export function addHistory(history:readonly KoHistory[],ep:KoEpisode,now=Date.now()):KoHistory[]{
 const key=ep.kind==='topic'?ep.topic??'':ep.kind==='link'?'link':'news';
 return [{key,title:ep.title,summary:ep.summary[0]??'',at:now},...history.filter(h=>!(h.key===key&&h.title===ep.title))].slice(0,KO_HISTORY_MAX);
}

// ---- 뉴스 하루 10번 ----
export type KoNewsCount={day:string;count:number};
export const newsLeft=(c:KoNewsCount|undefined,day:string)=>Math.max(0,KO_NEWS_DAILY-(c&&c.day===day?c.count:0));
export const bumpNews=(c:KoNewsCount|undefined,day:string):KoNewsCount=>({day,count:(c&&c.day===day?c.count:0)+1});

// ---- 저장 공간 정리 ----
export type KoProgressRecord={furthest:number;at:number}|undefined;
/** 다 들은 시각. 음성이 있는 문장을 끝까지 들었으면(furthest ≥ 문장 수) 그 기록 시각, 아니면 null. */
export function finishedAt(ep:KoEpisode,record:KoProgressRecord):number|null{
 const total=ep.lines.filter(l=>l.audio).length;
 return record&&total>0&&record.furthest>=total?record.at:null;
}
/** 지울 회차: 다 만든 회차 중 보관하지 않았고, 다 들은 지 7일이 지난 것. */
export function koCleanupTargets(eps:readonly KoEpisode[],progress:Record<string,KoProgressRecord>,now=Date.now()):string[]{
 return eps.filter(e=>{if(e.status!=='ready'||e.keep)return false;const at=finishedAt(e,progress[e.id]);return at!==null&&now-at>=KO_KEEP_DAYS*86400e3}).map(e=>e.id);
}
/** "다 들은 회차 지우기" 버튼: 보관하지 않은 다 들은 회차(기간 상관없이). */
export function koListenedTargets(eps:readonly KoEpisode[],progress:Record<string,KoProgressRecord>):string[]{
 return eps.filter(e=>e.status==='ready'&&!e.keep&&finishedAt(e,progress[e.id])!==null).map(e=>e.id);
}
