// 배움 링크: 저장한 링크와 그 링크에서 만든 행동·복습 카드·메모. 이 기기에만 둔다(AsyncStorage, 루틴 기록·백업과 따로).
// 모두 순수 함수다. 저장은 learnLinksStore.ts가 한다.
import {addDays,toDateKey} from './dateUtils';
import {youtubeVideoId} from './youtubeTranscript';

export const LEARN_LINKS_KEY='learnLinks.v1';
export type LearnSource='youtube'|'instagram'|'web';
export type RoutineSlot='morning'|'evening';
export type LearnAction={id:string;text:string;kind:'routine'|'goal';slot:RoutineSlot;addedTo?:'goal'|RoutineSlot};
/** done: 이미 본 복습 단계(1·3·7일). */
export type LearnCard={id:string;q:string;a:string;done:number[]};
export type LearnLink={
 id:string;url:string;source:LearnSource;title:string;savedAt:string;
 /** 분석에 쓸 글. 유튜브 자막이거나 사용자가 붙여 넣은 글. */
 sourceText?:string;textFrom?:'transcript'|'paste';
 actions:LearnAction[];cards:LearnCard[];analyzedAt?:string;memo:string;
};
export type LearnAnalysis={actions:{text:string;kind:'routine'|'goal';slot:RoutineSlot}[];cards:{q:string;a:string}[]};

/** 저장하고 며칠 뒤에 다시 보여 줄지. */
export const REVIEW_STAGES=[1,3,7] as const;
export const SOURCE_LABEL:Record<LearnSource,string>={youtube:'유튜브',instagram:'인스타그램',web:'웹'};

/** 앞뒤 공백을 지우고 주소 꼴이면 https를 붙인다. 주소가 아니면 null. */
export function normalizeUrl(input:string):string|null{
 const raw=input.trim().match(/https?:\/\/\S+/i)?.[0]??input.trim();
 if(!raw||/\s/.test(raw))return null;
 const withScheme=/^https?:\/\//i.test(raw)?raw:`https://${raw}`;
 try{const url=new URL(withScheme);return url.hostname.includes('.')?withScheme:null;}catch{return null;}
}

export function detectSource(url:string):LearnSource{
 if(youtubeVideoId(url))return 'youtube';
 try{const host=new URL(url).hostname.toLowerCase();if(host==='instagram.com'||host.endsWith('.instagram.com')||host==='instagr.am')return 'instagram';}catch{}
 return 'web';
}

function defaultTitle(url:string,source:LearnSource){
 if(source==='youtube')return '유튜브 영상';
 if(source==='instagram')return '인스타그램 게시물';
 try{return new URL(url).hostname.replace(/^www\./,'');}catch{return '링크';}
}

export function createLink(url:string,now=new Date(),id=`learn-${now.getTime()}`):LearnLink{
 const source=detectSource(url);
 return {id,url,source,title:defaultTitle(url,source),savedAt:now.toISOString(),actions:[],cards:[],memo:''};
}

export type LinkStatus='needsText'|'toAnalyze'|'ready';
export function linkStatus(link:LearnLink):LinkStatus{
 if(link.analyzedAt)return 'ready';
 return link.sourceText?.trim()?'toAnalyze':'needsText';
}
export const STATUS_LABEL:Record<LinkStatus,string>={needsText:'내용 필요',toAnalyze:'분석 전',ready:'정리됨'};

export const savedDay=(link:LearnLink)=>toDateKey(new Date(link.savedAt));

/** 오늘 보여 줄 단계: 지난 단계 중 가장 늦은 것. 그 단계를 이미 봤으면 없음. */
export function dueStage(link:LearnLink,card:LearnCard,today:string):number|null{
 const start=savedDay(link),passed=REVIEW_STAGES.filter(stage=>addDays(start,stage)<=today);
 if(!passed.length)return null;
 const top=passed[passed.length-1];
 return card.done.includes(top)?null:top;
}

export type DueCard={linkId:string;linkTitle:string;card:LearnCard;stage:number};
export function dueCards(links:LearnLink[],today:string):DueCard[]{
 const out:DueCard[]=[];
 for(const link of links)for(const card of link.cards){
  const stage=dueStage(link,card,today);
  if(stage!==null)out.push({linkId:link.id,linkTitle:link.title,card,stage});
 }
 return out;
}

/** 오늘까지 지난 단계를 모두 본 것으로 둔다(놓친 단계를 따로 다시 띄우지 않는다). */
export function markReviewed(links:LearnLink[],linkId:string,cardId:string,today:string):LearnLink[]{
 return links.map(link=>link.id!==linkId?link:{...link,cards:link.cards.map(card=>{
  if(card.id!==cardId)return card;
  const start=savedDay(link),passed=REVIEW_STAGES.filter(stage=>addDays(start,stage)<=today);
  return {...card,done:[...new Set([...card.done,...passed])].sort((a,b)=>a-b)};
 })});
}

export function updateLink(links:LearnLink[],id:string,change:(link:LearnLink)=>LearnLink):LearnLink[]{
 return links.map(link=>link.id===id?change(link):link);
}

/** 새 분석으로 행동·카드를 바꾼다. 이미 본 복습 단계는 카드가 새로 생기므로 처음부터다. */
export function applyAnalysis(link:LearnLink,analysis:LearnAnalysis,now=new Date()):LearnLink{
 const stamp=now.getTime();
 return {...link,analyzedAt:now.toISOString(),
  actions:analysis.actions.map((a,i)=>({id:`a${stamp}-${i}`,text:a.text,kind:a.kind,slot:a.slot})),
  cards:analysis.cards.map((c,i)=>({id:`c${stamp}-${i}`,q:c.q,a:c.a,done:[]}))};
}

const str=(v:unknown,max:number)=>typeof v==='string'&&v.length<=max;
function validLink(v:unknown):v is LearnLink{
 const l=v as LearnLink;
 return !!l&&typeof l==='object'&&str(l.id,100)&&str(l.url,4000)&&['youtube','instagram','web'].includes(l.source)&&str(l.title,300)
  &&Number.isFinite(Date.parse(l.savedAt))&&Array.isArray(l.actions)&&Array.isArray(l.cards)&&typeof l.memo==='string'
  &&l.cards.every(c=>!!c&&typeof c.q==='string'&&typeof c.a==='string'&&Array.isArray(c.done))
  &&l.actions.every(a=>!!a&&typeof a.text==='string');
}
/** 저장된 글을 읽는다. 읽지 못한 항목은 빼고, 글 전체가 깨졌으면 빈 목록. */
export function parseLearnLinks(raw:string|null):LearnLink[]{
 if(!raw)return [];
 try{const list=JSON.parse(raw);return Array.isArray(list)?list.filter(validLink):[];}catch{return [];}
}

export const TITLE_LIMIT=120,MEMO_LIMIT=4000,PASTE_LIMIT=30000;
