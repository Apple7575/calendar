// 오늘의 영상: 앱(Metro)·Edge Function(Deno)·jest가 함께 쓰는 순수 로직. import 없이 짠다.
export const LIMITS={normal:30,shorts:10} as const;
export type VideoKind='normal'|'shorts';
export type Verdict='fit'|'unsure'|'unfit';
export type ReviewReason='uncertain'|'overflow'|'ai_failed';
export type WatchStatus='unwatched'|'watching'|'done'|'not_interested';
export type Candidate={videoId:string;channelId:string;kind:VideoKind;publishedAt:string;verdict:Verdict|null;score:number;aiFailed?:boolean};
export type Placement={videoId:string;kind:VideoKind;slot:'today'|'review';reason:ReviewReason|null;aiRank:number|null};
export type RssEntry={videoId:string;channelId:string;title:string;publishedAt:string};
export type VideoMeta={videoId:string;durationS:number|null;liveBroadcastContent:string|null;hasLiveDetails:boolean};
export type WatchRow={videoId:string;kind:VideoKind;status:WatchStatus;watchedS:number;category:string|null};
export type DayStats={normal:{done:number;total:number;watchedS:number};shorts:{done:number;watchedS:number};byCategory:Record<string,number>};

const HOUR=3600000;

/** 영상 하루는 KST 04:00에 바뀐다: KST(ms-4h)의 날짜. */
export function videoDayKey(ms:number):string{
 return new Date(ms+9*HOUR-4*HOUR).toISOString().slice(0,10);
}

function unescapeXml(s:string):string{
 return s.replace(/&lt;/g,'<').replace(/&gt;/g,'>').replace(/&quot;/g,'"').replace(/&#39;|&apos;/g,"'").replace(/&amp;/g,'&');
}

function tag(block:string,name:string):string|null{
 const m=new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`).exec(block);
 return m?unescapeXml(m[1].trim()):null;
}

export function parseRss(xml:string):RssEntry[]{
 const out:RssEntry[]=[];
 if(typeof xml!=='string')return out;
 const re=/<entry>([\s\S]*?)<\/entry>/g;
 let m:RegExpExecArray|null;
 while((m=re.exec(xml))){
  const videoId=tag(m[1],'yt:videoId');
  const channelId=tag(m[1],'yt:channelId');
  const title=tag(m[1],'title');
  const publishedAt=tag(m[1],'published');
  if(videoId&&channelId&&publishedAt)out.push({videoId,channelId,title:title??'',publishedAt});
 }
 return out;
}

export function parseIsoDuration(s:string|null|undefined):number|null{
 if(typeof s!=='string')return null;
 const m=/^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?)?$/.exec(s);
 if(!m||m.slice(1).every(x=>x===undefined))return null;
 const n=(x:string|undefined)=>x?Number(x):0;
 return n(m[1])*86400+n(m[2])*3600+n(m[3])*60+n(m[4]);
}

export function isLive(m:VideoMeta):boolean{
 return m.liveBroadcastContent==='live'||m.liveBroadcastContent==='upcoming'||m.hasLiveDetails;
}

export function guessKind(durationS:number|null,shortsUrlOk:boolean|null):VideoKind{
 if(durationS===null)return 'normal';
 if(shortsUrlOk===true&&durationS<=180)return 'shorts';
 if(shortsUrlOk===null&&durationS<=60)return 'shorts';
 return 'normal';
}

const KINDS:VideoKind[]=['normal','shorts'];
const time=(s:string)=>{const t=Date.parse(s);return Number.isNaN(t)?0:t;};

export function placeDay(cands:Candidate[],opts:{blocked:Set<string>;useAi:boolean}):Placement[]{
 const out:Placement[]=[];
 for(const kind of KINDS){
  const list=cands.filter(c=>c.kind===kind&&!opts.blocked.has(c.videoId));
  const fit:Candidate[]=[];
  const review:Placement[]=[];
  for(const c of list){
   if(!opts.useAi){fit.push(c);continue;}
   if(c.aiFailed)review.push({videoId:c.videoId,kind,slot:'review',reason:'ai_failed',aiRank:null});
   else if(c.verdict==='unfit')continue;
   else if(c.verdict==='fit')fit.push(c);
   else review.push({videoId:c.videoId,kind,slot:'review',reason:'uncertain',aiRank:null});
  }
  fit.sort((a,b)=>(opts.useAi?b.score-a.score:0)||time(b.publishedAt)-time(a.publishedAt));
  fit.forEach((c,i)=>{
   if(i<LIMITS[kind])out.push({videoId:c.videoId,kind,slot:'today',reason:null,aiRank:i+1});
   else out.push({videoId:c.videoId,kind,slot:'review',reason:'overflow',aiRank:null});
  });
  out.push(...review);
 }
 return out;
}

export function swapIn(today:Placement[],incoming:Placement,outId:string|null):{today:Placement[];toReview:Placement|null}{
 const kind=incoming.kind;
 const inc:Placement={videoId:incoming.videoId,kind,slot:'today',reason:null,aiRank:incoming.aiRank};
 const sameKind=today.filter(p=>p.kind===kind).length;
 if(sameKind<LIMITS[kind])return {today:[...today,inc],toReview:null};
 const idx=outId===null?-1:today.findIndex(p=>p.videoId===outId&&p.kind===kind);
 if(idx<0)throw new Error('바꿀 영상을 골라 주세요.');
 const out=today[idx];
 const next=today.slice();
 next[idx]=inc;
 return {today:next,toReview:{videoId:out.videoId,kind:out.kind,slot:'review',reason:'overflow',aiRank:null}};
}

export function dayStats(rows:WatchRow[]):DayStats{
 const s:DayStats={normal:{done:0,total:0,watchedS:0},shorts:{done:0,watchedS:0},byCategory:{}};
 for(const r of rows){
  if(r.status==='not_interested')continue;
  if(r.kind==='normal'){
   s.normal.total+=1;
   if(r.status==='done')s.normal.done+=1;
   s.normal.watchedS+=r.watchedS;
   const k=r.category??'기타';
   s.byCategory[k]=(s.byCategory[k]??0)+r.watchedS;
  }else{
   if(r.status==='done')s.shorts.done+=1;
   s.shorts.watchedS+=r.watchedS;
  }
 }
 return s;
}

type Judged={verdict:Verdict;score:number;category:string;preview:{topic:string;summary:string;relevance:string}|null};

const str=(v:unknown)=>typeof v==='string'?v.trim().slice(0,300):'';

export function normalizeJudgement(raw:unknown,ids:string[]):Record<string,Judged>{
 const items=(raw as {items?:unknown}|null|undefined)?.items;
 if(!raw||typeof raw!=='object'||!Array.isArray(items))return {};
 const allowed=new Set(ids);
 const out:Record<string,Judged>={};
 for(const it of items){
  if(!it||typeof it!=='object')continue;
  const o=it as Record<string,unknown>;
  if(typeof o.id!=='string'||!allowed.has(o.id))continue;
  const verdict:Verdict=o.verdict==='fit'||o.verdict==='unsure'||o.verdict==='unfit'?o.verdict:'unsure';
  const n=typeof o.score==='number'&&Number.isFinite(o.score)?o.score:0;
  const score=Math.round(Math.min(100,Math.max(0,n)));
  const topic=str(o.topic);
  const summary=str(o.summary);
  out[o.id]={verdict,score,category:str(o.category),preview:topic&&summary?{topic,summary,relevance:str(o.relevance)}:null};
 }
 return out;
}

export type ChannelRow={channelId:string;registeredAt:string;enabled:boolean};

/** RSS에서 새로 받을 영상: 켜진 채널, 등록 시각 이후 게시, 이미 videos에 있는 영상과 중복은 뺀다. */
export function freshEntries(entries:RssEntry[],channels:ChannelRow[],known:Set<string>):RssEntry[]{
 const since=new Map<string,number>();
 for(const c of channels){
  const t=Date.parse(c.registeredAt);
  if(c.enabled&&!Number.isNaN(t))since.set(c.channelId,t);
 }
 const seen=new Set<string>();
 const out:RssEntry[]=[];
 for(const e of entries){
  const from=since.get(e.channelId);
  const t=Date.parse(e.publishedAt);
  if(from===undefined||Number.isNaN(t)||t<from)continue;
  if(known.has(e.videoId)||seen.has(e.videoId))continue;
  seen.add(e.videoId);
  out.push(e);
 }
 return out;
}

/** placeDay 뒤 오늘 자리 맞추기: 이미 오늘 today인 개수를 빼고 남은 자리만 today, 나머지는 review/overflow. */
export function planRun(cands:Candidate[],opts:{blocked:Set<string>;useAi:boolean;todayCount:Record<VideoKind,number>}):Placement[]{
 const used:Record<VideoKind,number>={normal:opts.todayCount.normal,shorts:opts.todayCount.shorts};
 return placeDay(cands,opts).map(p=>{
  if(p.slot!=='today')return p;
  if(used[p.kind]>=LIMITS[p.kind])return {videoId:p.videoId,kind:p.kind,slot:'review',reason:'overflow',aiRank:null};
  used[p.kind]+=1;
  return {...p,aiRank:used[p.kind]};
 });
}
