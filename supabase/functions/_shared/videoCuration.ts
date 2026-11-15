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
export const VIDEO_CATEGORIES=['AI / 딥러닝','프로그래밍','로봇 / 피지컬 AI','우주 / 과학','여행','경제 / 비즈니스','기타'] as const;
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
   const k=r.category||'기타';
   s.byCategory[k]=(s.byCategory[k]??0)+r.watchedS;
  }else{
   if(r.status==='done')s.shorts.done+=1;
   s.shorts.watchedS+=r.watchedS;
  }
 }
 return s;
}

export type Judged={verdict:Verdict;score:number;category:string;preview:{topic:string;summary:string;relevance:string}|null};
const CATEGORY_SET=new Set<string>(VIDEO_CATEGORIES);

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
  const cat=str(o.category);
  out[o.id]={verdict,score,category:CATEGORY_SET.has(cat)?cat:'기타',preview:topic&&summary?{topic,summary,relevance:str(o.relevance)}:null};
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

/** 켜진 채널 id. 꺼진 채널의 영상은 판정도 목록 넣기도 하지 않는다. */
export function enabledChannelIds(channels:{channelId:string;enabled:boolean}[]):Set<string>{
 return new Set(channels.filter(c=>c.enabled).map(c=>c.channelId));
}
/** 켜진 채널의 줄만 남긴다. */
export function onEnabledChannels<T extends {channel_id:string}>(rows:T[],enabled:Set<string>):T[]{
 return rows.filter(r=>enabled.has(r.channel_id));
}

// ── 실행 시간(Edge Function 벽시계 한도 아래) ─────────────────

/** 한 번 요청(예약이면 모든 사용자)에서 무거운 일(확인·AI 판정)에 쓸 시간. 넘으면 남은 영상은 다음 실행에서. */
export const RUN_BUDGET_MS=90000;
/** videos.list·쇼츠 확인은 이 시간까지만 새 묶음을 시작한다. */
export const META_BUDGET_MS=40000;
/** AI 판정 한 번의 최대 시간과, 이보다 적게 남으면 시작하지 않는 시간. */
export const JUDGE_TIMEOUT_MS=90000;
export const JUDGE_MIN_MS=20000;
/** 이만큼 넘게 'running'이면 멈춘 실행으로 본다. */
export const RUN_STALE_MS=10*60000;
/** videos.list가 403(유튜브 권한 없음)일 때 video_runs.error. */
export const YOUTUBE_SCOPE_ERROR='youtube_scope';

/** 남은 실행 시간 안에서 AI 판정 한 번에 줄 시간(ms). 모자라면 null — 판정을 멈추고 다음 실행에 남긴다. */
export function judgeTimeoutMs(elapsedMs:number):number|null{
 const left=RUN_BUDGET_MS-elapsedMs;
 return left<JUDGE_MIN_MS?null:Math.min(JUDGE_TIMEOUT_MS,left);
}
/** 확인(videos.list·쇼츠) 묶음을 새로 시작해도 되는지. */
export function metaHasTime(elapsedMs:number):boolean{
 return elapsedMs<META_BUDGET_MS;
}

export type RunView={status:'running'|'done'|'failed';error:string|null};
/** video_runs 줄을 앱에 보일 상태로. started_at이 RUN_STALE_MS보다 오래된 'running'은 멈춘 것이라 실패('stale')로 본다. */
export function runView(row:{status:string;error?:string|null;started_at?:string|null},nowMs:number):RunView{
 const status=row.status==='done'||row.status==='failed'?row.status:'running';
 if(status==='running'){
  const t=row.started_at?Date.parse(row.started_at):NaN;
  if(!Number.isNaN(t)&&nowMs-t>RUN_STALE_MS)return {status:'failed',error:'stale'};
 }
 return {status,error:row.error??null};
}

// ── AI 판단(Task 9) ─────────────────────────────────────

export type InterestProfile={categories:string[];likes:string;formats:string;excludes:string;extra:string};
export type JudgeItem={id:string;title:string;description:string;channel:string;durationS:number|null;kind:VideoKind};
export const JUDGE_BATCH=20;
export const JUDGE_DESC_LIMIT=1500;

/** 관심사 칸이 하나라도 차 있으면 AI로 고른다. 비어 있으면 최신순(설정 안내는 앱에서). */
export function hasInterests(p:InterestProfile|null|undefined):boolean{
 if(!p)return false;
 return (p.categories??[]).length>0||[p.likes,p.formats,p.excludes,p.extra].some(t=>typeof t==='string'&&t.trim()!=='');
}

const JUDGE_RULES='사용자가 직접 적은 관심사만 기준으로 판단한다. 관심사를 넓히거나 추측하지 않는다. 제목·설명에 없는 내용은 쓰지 않는다. 판단이 어려우면 unsure.';

export function judgePrompt(p:InterestProfile,items:JudgeItem[]):{system:string;user:string}{
 const system=[
  '너는 사용자가 구독한 유튜브 채널의 새 영상을 사용자의 관심사에 맞는지 판단하는 도우미다.',
  JUDGE_RULES,
  "입력 interests의 칸: '관심 분야'(고른 분야), '좋아하는 주제', '선호 형식', '빼고 싶은 것', '기타 조건'.",
  "'빼고 싶은 것'에 해당하면 unfit.",
  '출력: {"items":[...]} JSON. 영상마다 하나씩, 입력의 id를 그대로 쓴다.',
  '- id: 입력 영상의 id',
  '- verdict: fit(관심사에 맞음) | unsure(애매함) | unfit(맞지 않음)',
  '- score: 0~100 정수, 관심사와 맞는 정도',
  `- category: 다음 중 하나 — ${VIDEO_CATEGORIES.join(', ')}`,
  '- topic: 핵심 주제 한 줄(한국어)',
  '- summary: 제목·설명에 있는 내용만으로 2~3문장 요약(한국어)',
  '- relevance: 사용자가 적은 관심사와 어떻게 연결되는지 한 문장(한국어). 연결이 없으면 빈 문자열',
  'kind가 shorts인 영상은 topic·summary·relevance를 빈 문자열로 둔다.',
 ].join('\n');
 const user=JSON.stringify({
  interests:{'관심 분야':p.categories,'좋아하는 주제':p.likes,'선호 형식':p.formats,'빼고 싶은 것':p.excludes,'기타 조건':p.extra},
  videos:items.map(i=>({id:i.id,title:i.title,description:(i.description??'').slice(0,JUDGE_DESC_LIMIT),channel:i.channel,durationS:i.durationS,kind:i.kind})),
 });
 return {system,user};
}

/** chat completions response_format용 json_schema(strict: 모든 칸 required, additionalProperties false). */
export const JUDGE_SCHEMA={
 name:'video_judgements',
 schema:{
  type:'object',
  additionalProperties:false,
  required:['items'],
  properties:{
   items:{
    type:'array',
    items:{
     type:'object',
     additionalProperties:false,
     required:['id','verdict','score','category','topic','summary','relevance'],
     properties:{
      id:{type:'string'},
      verdict:{type:'string',enum:['fit','unsure','unfit']},
      score:{type:'integer'},
      category:{type:'string',enum:[...VIDEO_CATEGORIES]},
      topic:{type:'string'},
      summary:{type:'string'},
      relevance:{type:'string'},
     },
    },
   },
  },
 },
};

export type JudgePatch={verdict:Verdict;score:number;category:string;preview:Judged['preview'];judged_at:string;ai_error:null}|{ai_error:string};

/** 묶음 결과를 videos에 저장할 patch로. failure가 있으면 묶음 전체가 실패, 답이 빠진 영상은 'missing'. 쇼츠는 미리보기 없음. */
export function judgePatches(judged:Record<string,Judged>,items:{id:string;kind:VideoKind}[],now:string,failure:string|null):Record<string,JudgePatch>{
 const out:Record<string,JudgePatch>={};
 for(const it of items){
  const j=failure?undefined:judged[it.id];
  if(failure)out[it.id]={ai_error:failure};
  else if(!j)out[it.id]={ai_error:'missing'};
  else out[it.id]={verdict:j.verdict,score:j.score,category:j.category,preview:it.kind==='shorts'?null:j.preview,judged_at:now,ai_error:null};
 }
 return out;
}

export type CandidateRow={videoId:string;channelId:string;kind:VideoKind;publishedAt:string;verdict:Verdict|null;score:number|null;judgedAt:string|null;aiError:string|null};

/** videos 줄을 후보로. AI로 고를 때 아직 판정도 실패도 없는 영상은 null(다음 실행까지 기다린다). */
export function candidateFromRow(r:CandidateRow,useAi:boolean):Candidate|null{
 const aiFailed=!r.judgedAt&&!!r.aiError;
 if(useAi&&!r.judgedAt&&!aiFailed)return null;
 return {videoId:r.videoId,channelId:r.channelId,kind:r.kind,publishedAt:r.publishedAt,verdict:r.verdict??null,score:r.score??0,aiFailed};
}

/** 오늘 today 개수. 관심 없음(blocked) 영상은 오늘에서 빠진 것이라 세지 않는다. */
export function countToday(rows:{videoId:string;kind:VideoKind}[],blocked:Set<string>):Record<VideoKind,number>{
 const n:Record<VideoKind,number>={normal:0,shorts:0};
 for(const r of rows){
  if(blocked.has(r.videoId))continue;
  if(r.kind==='normal'||r.kind==='shorts')n[r.kind]+=1;
 }
 return n;
}

// ── 결산(Task 10) ───────────────────────────────────────

/** 그날 today 항목에 시청 기록·카테고리를 붙여 dayStats 입력으로. 기록이 없으면 안 본 것. */
export function watchRowsFor(
 items:{videoId:string;kind:VideoKind}[],
 videos:{videoId:string;category:string|null}[],
 watch:{videoId:string;status:WatchStatus;watchedS:number}[],
):WatchRow[]{
 const cat=new Map(videos.map(v=>[v.videoId,v.category]));
 const w=new Map(watch.map(x=>[x.videoId,x]));
 return items.map(it=>{
  const x=w.get(it.videoId);
  const s=typeof x?.watchedS==='number'&&Number.isFinite(x.watchedS)?Math.max(0,x.watchedS):0;
  return {videoId:it.videoId,kind:it.kind,status:x?.status??'unwatched',watchedS:s,category:cat.get(it.videoId)??null};
 });
}

/** "YYYY-MM-DD"의 하루 전. */
export function prevDayKey(day:string):string{
 return new Date(Date.parse(day+'T00:00:00Z')-24*HOUR).toISOString().slice(0,10);
}

/** 마치기 요청의 day: 형식이 맞고 오늘(영상 하루 기준) 이전이거나 같아야 한다. */
export function canFinishDay(day:unknown,today:string):day is string{
 if(typeof day!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(day))return false;
 const t=Date.parse(day+'T00:00:00Z');
 if(Number.isNaN(t)||new Date(t).toISOString().slice(0,10)!==day)return false;
 return day<=today;
}

const minutes=(s:number)=>Math.round(s/60);
const BRIEFING_TITLES=10;

/** 결산 한 줄 브리핑 프롬프트. 본 시간이 하나도 없으면 null(AI를 부르지 않는다). */
export function briefingPrompt(stats:DayStats,doneTitles:string[]):{system:string;user:string}|null{
 if(stats.normal.watchedS<=0&&stats.shorts.watchedS<=0)return null;
 const system=[
  '너는 사용자가 하루 동안 본 유튜브 영상 기록을 보고 한 문장으로 짧게 정리해 주는 도우미다.',
  '한국어 한 문장, 60자 안팎, 부드러운 존댓말(~요)로 쓴다.',
  '입력에 있는 숫자·카테고리·제목만 쓴다. 없는 내용을 지어내지 않는다. 훈계·평가·다음 할 일 권유는 하지 않는다.',
  '출력: {"briefing":"..."} JSON.',
 ].join('\n');
 const categoryMinutes:Record<string,number>={};
 for(const [k,v] of Object.entries(stats.byCategory))if(v>0)categoryMinutes[k]=minutes(v);
 const user=JSON.stringify({
  normal:{done:stats.normal.done,total:stats.normal.total,watchedMinutes:minutes(stats.normal.watchedS)},
  shorts:{done:stats.shorts.done,watchedMinutes:minutes(stats.shorts.watchedS)},
  categoryMinutes,
  doneTitles:doneTitles.slice(0,BRIEFING_TITLES).map(t=>t.slice(0,120)),
 });
 return {system,user};
}

export const BRIEFING_SCHEMA={
 name:'video_briefing',
 schema:{type:'object',additionalProperties:false,required:['briefing'],properties:{briefing:{type:'string'}}},
};

export function normalizeBriefing(raw:unknown):string|null{
 if(!raw||typeof raw!=='object')return null;
 const b=(raw as {briefing?:unknown}).briefing;
 if(typeof b!=='string')return null;
 const t=b.trim().slice(0,200);
 return t||null;
}
