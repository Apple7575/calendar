import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from '../supabase';
import {getAccessToken} from '../googleTokens';
import {runView,swapIn,VIDEO_CATEGORIES} from '../../../supabase/functions/_shared/videoCuration';
import type {VideoKind,ReviewReason,WatchStatus,Placement,DayStats} from '../../../supabase/functions/_shared/videoCuration';

export type VideoCard={videoId:string;title:string;channelTitle:string;thumb:string|null;durationS:number|null;kind:VideoKind;status:WatchStatus;positionS:number;watchedS:number;slot:'today'|'review';reason:ReviewReason|null;day:string;rank:number;preview:{topic:string;summary:string;relevance:string}|null;category:string|null};
export type SubscriptionChannel={channelId:string;title:string;thumb:string|null};
export type Interests={categories:string[];likes:string;formats:string;excludes:string;extra:string};
export type DaySummary={day:string;stats:DayStats;briefing:string|null;seenAt:string|null};
export {VIDEO_CATEGORIES};

type Row=Record<string,any>;
type WatchPatch={status?:WatchStatus;positionS?:number;watchedS?:number};
const QUEUE_KEY='videoWatchQueue';

async function userId():Promise<string>{
 const {data}=await supabase.auth.getUser();
 const id=data.user?.id;
 if(!id)throw new Error('로그인이 필요해요.');
 return id;
}
function check(error:{message:string}|null|undefined){if(error)throw new Error(error.message);}

/** Builds cards from video_items rows, joining videos, channel titles and watch rows. */
async function cardsFor(items:Row[]):Promise<(VideoCard&{userRank:number|null;aiRank:number|null})[]>{
 if(!items.length)return [];
 const ids=items.map(i=>i.video_id);
 const {data:vs,error:e1}=await supabase.from('videos').select('*').in('video_id',ids);check(e1);
 const {data:ws,error:e2}=await supabase.from('video_watch').select('*').in('video_id',ids);check(e2);
 const {data:cs,error:e3}=await supabase.from('video_channels').select('channel_id,title');check(e3);
 const vmap=new Map<string,Row>((vs??[]).map((v:Row)=>[v.video_id,v]));
 const wmap=new Map<string,Row>((ws??[]).map((w:Row)=>[w.video_id,w]));
 const cmap=new Map<string,string>((cs??[]).map((c:Row)=>[c.channel_id,c.title]));
 const out:(VideoCard&{userRank:number|null;aiRank:number|null})[]=[];
 for(const it of items){
  const v=vmap.get(it.video_id);if(!v)continue;
  const w=wmap.get(it.video_id);
  out.push({
   videoId:it.video_id,title:v.title,channelTitle:cmap.get(v.channel_id)??'',thumb:v.thumb??null,durationS:v.duration_s??null,
   kind:it.kind,status:(w?.status??'unwatched') as WatchStatus,positionS:w?.position_s??0,watchedS:w?.watched_s??0,
   slot:it.slot,reason:it.reason??null,day:it.day,rank:it.user_rank??it.ai_rank??Number.MAX_SAFE_INTEGER,
   preview:v.preview??null,category:v.category?v.category:null,userRank:it.user_rank??null,aiRank:it.ai_rank??null,
  });
 }
 return out;
}
const strip=({userRank,aiRank,...card}:VideoCard&{userRank:number|null;aiRank:number|null}):VideoCard=>card;
const byRank=(a:VideoCard,b:VideoCard)=>a.rank-b.rank;

async function writeWatch(videoId:string,patch:WatchPatch):Promise<void>{
 const uid=await userId();
 const now=new Date().toISOString();
 const row:Row={user_id:uid,video_id:videoId,updated_at:now};
 if(patch.status!==undefined)row.status=patch.status;
 if(patch.positionS!==undefined)row.position_s=Math.round(patch.positionS);
 if(patch.watchedS!==undefined)row.watched_s=Math.round(patch.watchedS);
 if(patch.status==='done')row.completed_at=now;
 const {error}=await supabase.from('video_watch').upsert(row,{onConflict:'user_id,video_id'});
 check(error);
}
async function readQueue():Promise<{videoId:string;patch:WatchPatch}[]>{
 try{const raw=await AsyncStorage.getItem(QUEUE_KEY);const v=raw?JSON.parse(raw):[];return Array.isArray(v)?v:[];}catch{return [];}
}
async function writeQueue(q:{videoId:string;patch:WatchPatch}[]):Promise<void>{
 try{if(q.length)await AsyncStorage.setItem(QUEUE_KEY,JSON.stringify(q));else await AsyncStorage.removeItem(QUEUE_KEY);}catch{}
}
/** 완료·관심 없음은 끝난 상태: 밀린 'watching'이 덮지 못한다. */
const isFinal=(s:WatchStatus|undefined|null)=>s==='done'||s==='not_interested';
/** 밀린 저장과 새 저장이 겹쳐 순서가 섞이지 않게 줄 세운다. */
let queueTurn:Promise<void>=Promise.resolve();
function inTurn<T>(fn:()=>Promise<T>):Promise<T>{
 const r=queueTurn.then(fn,fn);
 queueTurn=r.then(()=>undefined,()=>undefined);
 return r;
}
async function serverStatus(videoId:string):Promise<WatchStatus|null>{
 const {data,error}=await supabase.from('video_watch').select('status').eq('video_id',videoId).maybeSingle();check(error);
 return (data?.status??null) as WatchStatus|null;
}
async function flushNow():Promise<void>{
 const q=await readQueue();
 if(!q.length)return;
 const left:typeof q=[];
 for(const e of q){
  // 같은 영상의 앞선 저장이 아직 밀려 있으면 순서를 지키려고 이것도 남긴다.
  if(left.some(l=>l.videoId===e.videoId)){left.push(e);continue;}
  try{
   // 밀린 'watching'은 이미 끝난 영상(완료·관심 없음)을 되돌리지 않는다. 위치도 옛 값이라 통째로 버린다.
   if(e.patch.status==='watching'&&isFinal(await serverStatus(e.videoId)))continue;
   await writeWatch(e.videoId,e.patch);
  }catch{left.push(e);}
 }
 await writeQueue(left);
}
/** 앞 저장 위에 뒤 저장을 얹는다. 위치·본 초는 뒤 값, 상태는 뒤 값이되 'watching'은 끝난 상태를 덮지 않는다. */
export function mergeWatchPatch(prev:WatchPatch,next:WatchPatch):WatchPatch{
 const out:WatchPatch={...prev,...next};
 if(next.status===undefined||(next.status==='watching'&&isFinal(prev.status)))out.status=prev.status;
 if(out.status===undefined)delete out.status;
 return out;
}
export function saveWatch(videoId:string,patch:WatchPatch):Promise<void>{
 return inTurn(async()=>{
  // 밀린 저장을 먼저 보내, 나중 저장(예: 완료)이 옛 저장에 덮이지 않게 한다.
  await flushNow();
  const q=await readQueue();
  const queued=q.filter(e=>e.videoId===videoId);
  // 아직 못 보낸 같은 영상의 저장은 이번 저장에 합쳐 한 번에 쓴다(끝난 상태는 지킨다).
  const full=mergeWatchPatch(queued.reduce((acc,e)=>mergeWatchPatch(acc,e.patch),{} as WatchPatch),patch);
  try{
   await writeWatch(videoId,full);
   // 바로 쓰기가 되면 같은 영상의 밀린 저장은 더 옛 값이라 버린다.
   if(queued.length)await writeQueue(q.filter(e=>e.videoId!==videoId));
  }catch{
   q.push({videoId,patch});
   await writeQueue(q);
  }
 });
}
export function flushWatchQueue():Promise<void>{return inTurn(flushNow);}

export async function loadToday(day:string){
 await flushWatchQueue();
 const {data:items,error}=await supabase.from('video_items').select('*').eq('day',day).eq('slot','today');check(error);
 const cards=(await cardsFor(items??[])).map(strip).filter(c=>c.status!=='not_interested').sort(byRank);
 const {data:runRow,error:e2}=await supabase.from('video_runs').select('*').eq('day',day).maybeSingle();check(e2);
 return {
  normal:cards.filter(c=>c.kind==='normal'),shorts:cards.filter(c=>c.kind==='shorts'),
  run:runRow?runView(runRow,Date.now()):null,
 };
}
export async function loadReview():Promise<VideoCard[]>{
 const {data,error}=await supabase.from('video_items').select('*').eq('slot','review');check(error);
 return (await cardsFor(data??[])).map(strip).filter(c=>c.status!=='not_interested').sort(byRank);
}
/** One card by id for the player: today's slot first, then the newest day. Null when the video is not in any list. */
export async function loadVideo(videoId:string):Promise<VideoCard|null>{
 await flushWatchQueue();
 const {data,error}=await supabase.from('video_items').select('*').eq('video_id',videoId);check(error);
 const cards=(await cardsFor(data??[])).map(strip);
 cards.sort((a,b)=>(a.slot===b.slot?0:a.slot==='today'?-1:1)||(a.day<b.day?1:a.day>b.day?-1:0));
 return cards[0]??null;
}
function toSummary(r:Row):DaySummary{return {day:r.day,stats:r.stats,briefing:r.briefing??null,seenAt:r.seen_at??null};}
export async function loadArchive(beforeDay:string,limitDays=14):Promise<{day:string;done:VideoCard[];missed:VideoCard[];summary:DaySummary|null}[]>{
 const {data,error}=await supabase.from('video_items').select('*').eq('slot','today').lt('day',beforeDay).order('day',{ascending:false});check(error);
 const rows:Row[]=data??[];
 const days=[...new Set(rows.map(r=>r.day as string))].sort().reverse().slice(0,limitDays);
 if(!days.length)return [];
 const cards=(await cardsFor(rows.filter(r=>days.includes(r.day)))).map(strip);
 const {data:sums,error:e2}=await supabase.from('video_summaries').select('*').in('day',days);check(e2);
 const smap=new Map<string,Row>((sums??[]).map((s:Row)=>[s.day,s]));
 return days.map(d=>{
  const list=cards.filter(c=>c.day===d).sort(byRank);
  const s=smap.get(d);
  return {day:d,done:list.filter(c=>c.status==='done'),missed:list.filter(c=>c.status!=='done'&&c.status!=='not_interested'),summary:s?toSummary(s):null};
 });
}

export async function reorder(day:string,kind:VideoKind,ids:string[]):Promise<void>{
 for(let i=0;i<ids.length;i++){
  const {error}=await supabase.from('video_items').update({user_rank:i+1}).eq('day',day).eq('kind',kind).eq('video_id',ids[i]);check(error);
 }
}
export async function moveToToday(videoId:string,outId:string|null,day:string):Promise<void>{
 const {data:todayRows,error}=await supabase.from('video_items').select('*').eq('day',day).eq('slot','today');check(error);
 const {data:incRows,error:e2}=await supabase.from('video_items').select('*').eq('video_id',videoId);check(e2);
 const inc=(incRows??[])[0];
 if(!inc)throw new Error('영상을 찾을 수 없어요.');
 const today:Placement[]=(todayRows??[]).filter((r:Row)=>r.video_id!==videoId).map((r:Row)=>({videoId:r.video_id,kind:r.kind,slot:'today',reason:null,aiRank:r.ai_rank??null}));
 // 관심 없음으로 오늘에서 뺀 영상은 자리를 차지하지 않는다.
 const ids=today.map(p=>p.videoId);
 const {data:gone,error:e5}=ids.length?await supabase.from('video_watch').select('video_id').eq('status','not_interested').in('video_id',ids):{data:[],error:null};check(e5);
 const blocked=new Set((gone??[]).map((r:Row)=>r.video_id as string));
 const res=swapIn(today.filter(p=>!blocked.has(p.videoId)),{videoId,kind:inc.kind,slot:'review',reason:inc.reason??null,aiRank:inc.ai_rank??null},outId);
 if(res.toReview){
  const {error:e3}=await supabase.from('video_items').update({slot:'review',reason:'overflow',user_rank:null}).eq('video_id',res.toReview.videoId);check(e3);
 }
 const {error:e4}=await supabase.from('video_items').update({slot:'today',reason:null,day,user_rank:null}).eq('video_id',videoId);check(e4);
}

export async function runCurate():Promise<void>{
 const {error}=await supabase.functions.invoke('video-curate',{body:{}});check(error);
}
export async function finishDay(day:string):Promise<void>{
 const {error}=await supabase.functions.invoke('video-curate',{body:{action:'finish',day}});check(error);
}

export async function fetchSubscriptions():Promise<SubscriptionChannel[]>{
 const token=await getAccessToken();
 const out:SubscriptionChannel[]=[];
 let page:string|undefined;
 do{
  const url='https://www.googleapis.com/youtube/v3/subscriptions?mine=true&part=snippet&maxResults=50'+(page?`&pageToken=${encodeURIComponent(page)}`:'');
  const res=await fetch(url,{headers:{Authorization:`Bearer ${token}`}});
  if(!res.ok)throw new Error(`구독 목록을 불러오지 못했어요 (${res.status}).`);
  const json=await res.json();
  for(const it of json.items??[]){
   const s=it.snippet;const id=s?.resourceId?.channelId;
   if(id)out.push({channelId:id,title:s.title??'',thumb:s.thumbnails?.default?.url??null});
  }
  page=json.nextPageToken;
 }while(page);
 return out;
}
export async function loadChannels(){
 const {data,error}=await supabase.from('video_channels').select('*').order('title',{ascending:true});check(error);
 return (data??[]).map((r:Row)=>({channelId:r.channel_id as string,title:r.title as string,thumb:(r.thumb??null) as string|null,enabled:!!r.enabled,registeredAt:r.registered_at as string}));
}
export async function saveChannel(ch:SubscriptionChannel,enabled:boolean):Promise<void>{
 const uid=await userId();
 const {data:ex,error}=await supabase.from('video_channels').select('channel_id').eq('channel_id',ch.channelId).maybeSingle();check(error);
 if(ex){
  const {error:e2}=await supabase.from('video_channels').update({title:ch.title,thumb:ch.thumb,enabled}).eq('channel_id',ch.channelId);check(e2);
 }else{
  const {error:e3}=await supabase.from('video_channels').insert({user_id:uid,channel_id:ch.channelId,title:ch.title,thumb:ch.thumb,enabled,registered_at:new Date().toISOString()});check(e3);
 }
}

export async function loadInterests():Promise<Interests>{
 const {data,error}=await supabase.from('video_interests').select('*').maybeSingle();check(error);
 return {categories:data?.categories??[],likes:data?.likes??'',formats:data?.formats??'',excludes:data?.excludes??'',extra:data?.extra??''};
}
export async function saveInterests(i:Interests):Promise<void>{
 const uid=await userId();
 const {error}=await supabase.from('video_interests').upsert({user_id:uid,...i,updated_at:new Date().toISOString()},{onConflict:'user_id'});check(error);
}

export async function loadUnseenSummary():Promise<DaySummary|null>{
 const {data,error}=await supabase.from('video_summaries').select('*').is('seen_at',null).order('day',{ascending:false}).limit(1);check(error);
 const r=(data??[])[0];
 return r?toSummary(r):null;
}
/** 그 day 결산 하나만 본 것으로. 이미 본 날의 seen_at은 그대로 둔다. 다른 날의 안 본 결산은 다음 실행 때 하나씩 뜬다. */
export async function markSummarySeen(day:string):Promise<void>{
 const {error}=await supabase.from('video_summaries').update({seen_at:new Date().toISOString()}).eq('day',day).is('seen_at',null);check(error);
}
export async function loadSummary(day:string):Promise<DaySummary|null>{
 const {data,error}=await supabase.from('video_summaries').select('*').eq('day',day).maybeSingle();check(error);
 return data?toSummary(data):null;
}
