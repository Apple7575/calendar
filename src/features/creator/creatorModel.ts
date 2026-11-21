/**
 * 11/19 유튜버 연습(학습 탭 다섯 번째 칸 '유튜버'). 순수 계산만 둔다(jest: src/__tests__/creatorModel.test.ts).
 * - 대본: 내 대본(훅·본론·마무리)과 따라 하기(링크 자막·AI 받아 적기, 시각이 붙은 줄). 모든 줄은 사용자가 고칠 수 있다.
 * - 찍은 영상은 사진 앱에만 저장되고 서버로 보내지 않는다. 여기에는 대본과 촬영 기록(길이·속도·빠뜨린 곳)만 남는다.
 */
import {readAloudMarks,readPieces,type Piece,type ReadMarks,type Span} from '../routine/speaking/readAloudWords';

export type ScriptKind='mine'|'follow';
/** label: 내 대본의 '훅'·'본론'·'마무리'(또는 사용자가 쓴 이름). at: 따라 하기 원본에서 이 줄이 시작하는 초. */
export type ScriptPart={id:string;text:string;label?:string;at?:number};
export type ScriptSource={videoId:string;title?:string;via:'captions'|'ai';originalSeconds?:number};
export type CreatorScript={id:string;title:string;kind:ScriptKind;parts:ScriptPart[];notes?:string;source?:ScriptSource;createdAt:string;updatedAt:string};
export type Hesitation={atSec:number;kind:'pause'|'filler';word?:string};
export type SkippedPart={text:string;atSec:number};
/** recognized=false면 속도·빠뜨린 곳·머뭇거림은 없다(reason에 이유). */
export type TakeStats={recognized:boolean;reason?:string;spm?:number;skipped:SkippedPart[];hesitations:Hesitation[];followMode:'voice'|'time'|'manual'};
export type Visibility='private'|'public';
export type CreatorTake={id:string;scriptId:string;scriptTitle:string;kind:ScriptKind;n:number;at:string;seconds:number;sizeBytes?:number;saved:boolean;
 stats:TakeStats;upload?:{at:string;visibility:Visibility};photosCleared?:boolean};
export type FollowSetting='auto'|'manual';
export type CreatorPrefs={size:number;follow:FollowSetting;countdown:boolean;spm:number};
export type CreatorState={v:1;scripts:CreatorScript[];takes:CreatorTake[];prefs:CreatorPrefs};

export const SHORTS_MAX_SECONDS=60;
/** 쇼츠 듣기 편한 속도(한글 음절/분). 300~350 사이를 '적당해요'로 본다. */
export const TARGET_SPM=320;
export const PACE_BAND={low:300,high:350} as const;
export const SPM_RANGE={min:200,max:450,step:20} as const;
export const SIZE_RANGE={min:16,max:34,step:2} as const;
export const DEFAULT_PREFS:CreatorPrefs={size:22,follow:'auto',countdown:true,spm:TARGET_SPM};
export const LIMITS={scripts:60,takes:200,parts:80,part:2000,title:80,notes:2000} as const;
/** 쉰 틈이 이보다 길면 머뭇거림(1.2초). */
export const HESITATION_GAP_MS=1200;
/** 녹화 중 목소리 인식이 이만큼 아무 결과도 없으면 시간에 맞춰 넘기기로 바꾼다. 첫 결과는 조금 더 기다린다. */
export const SILENT_SWITCH_MS=6000;
export const FIRST_RESULT_GRACE_MS=3000;

export const emptyState=():CreatorState=>({v:1,scripts:[],takes:[],prefs:{...DEFAULT_PREFS}});

// ── 글자 세기 ──
const HANGUL=/[가-힣]/;
/**
 * 읽는 양(음절 단위). 한글은 한 글자가 1, 영문·숫자는 단어마다 글자 수의 절반(올림)으로 센다(대략 읽는 소리 수).
 * '[inaudible]' 같은 표시는 세지 않는다.
 */
export function speechUnits(text:string):number{
 let n=0;const t=text.replace(/\[[^\]]*\]/g,' ');
 for(const ch of t)if(HANGUL.test(ch))n++;
 for(const w of t.match(/[A-Za-z0-9]+/g)??[])n+=Math.ceil(w.length/2);
 return n;
}
export const hangulSyllables=(text:string)=>Array.from(text).filter(ch=>HANGUL.test(ch)).length;
/** 읽는 데 걸리는 초(목표 속도 기준). */
export function estimateSeconds(text:string,spm=TARGET_SPM):number{
 const u=speechUnits(text);return u?Math.max(1,Math.round(u/spm*60)):0;
}
/** 분당 음절. 들린 말 기준. 3초보다 짧으면 재지 않는다. */
export function syllablesPerMinute(heard:string,seconds:number):number|null{
 if(!(seconds>=3))return null;
 const u=speechUnits(heard);if(!u)return null;
 return Math.round(u/seconds*60);
}
export function paceLabel(spm:number):'느려요'|'적당해요'|'빨라요'{
 return spm<PACE_BAND.low-10?'느려요':spm>PACE_BAND.high+10?'빨라요':'적당해요';
}
export const clock=(sec:number)=>{const s=Math.max(0,Math.round(sec));return `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`};
export const clock2=(sec:number)=>{const s=Math.max(0,Math.floor(sec));return `${String(Math.floor(s/60)).padStart(2,'0')}:${String(s%60).padStart(2,'0')}`};

// ── 대본 ──
export const scriptText=(s:Pick<CreatorScript,'parts'>)=>s.parts.map(p=>p.text.trim()).filter(Boolean).join('\n');
export type PartTiming={id:string;label?:string;seconds:number};
export function partTimings(parts:ScriptPart[],spm=TARGET_SPM):{parts:PartTiming[];total:number;fits:boolean}{
 const out=parts.map(p=>({id:p.id,...(p.label?{label:p.label}:{}),seconds:estimateSeconds(p.text,spm)}));
 const total=estimateSeconds(parts.map(p=>p.text).join(' '),spm);
 return {parts:out,total,fits:total<=SHORTS_MAX_SECONDS};
}
let seq=0;
export const newId=(prefix:string,now=Date.now())=>`${prefix}-${now.toString(36)}${(seq++).toString(36)}${Math.random().toString(36).slice(2,6)}`;
/** AI 다듬은 세 부분 → 대본 줄. */
export function partsFromPolish(parts:{label:string;text:string}[]):ScriptPart[]{
 return parts.map(p=>({id:newId('p'),label:p.label,text:p.text.trim()}));
}
/** 시각이 붙은 줄(자막·AI 받아 적기) → 따라 하기 대본 줄. 너무 잘게 쪼개진 자막은 문장 끝까지 이어 붙인다. */
export function partsFromTimed(lines:{start:number;text:string}[],maxChars=90):ScriptPart[]{
 const out:ScriptPart[]=[];
 for(const l of lines){
  const text=l.text.replace(/\s+/g,' ').trim();if(!text)continue;
  const last=out[out.length-1];
  if(last&&!/[.!?。…？！]$/.test(last.text)&&last.text.length+text.length+1<=maxChars){last.text=`${last.text} ${text}`;continue}
  out.push({id:newId('p'),text,at:Math.max(0,Math.round(l.start))});
 }
 return out;
}
/** 따라 하기 대본을 내 대본으로: 줄은 그대로(시각은 뺀다), 원본 표시는 남긴다. */
export function importAsMine(src:CreatorScript,now=Date.now()):CreatorScript{
 const iso=new Date(now).toISOString();
 return {id:newId('s',now),title:src.title,kind:'mine',parts:src.parts.map(p=>({id:newId('p',now),text:p.text,...(p.label?{label:p.label}:{})})),
  ...(src.source?{source:{...src.source}}:{}),createdAt:iso,updatedAt:iso};
}

// ── 프롬프터 줄 ──
export type PromptLine={text:string;start:number;end:number;partId:string};
/** 대본을 읽을 줄로 나눈다(문장 끝·줄바꿈). start/end: promptSource 안의 글자 위치. */
export function promptLines(parts:ScriptPart[]):{source:string;lines:PromptLine[]}{
 const lines:PromptLine[]=[];let source='';
 for(const p of parts){
  const sentences=p.text.split(/\n+/).flatMap(l=>l.match(/[^.!?。…？！]+[.!?。…？！]*["'”’)]*\s*/g)??[]).map(s=>s.trim()).filter(Boolean);
  for(const s of sentences){
   if(source)source+=' ';
   lines.push({text:s,start:source.length,end:source.length+s.length,partId:p.id});source+=s;
  }
 }
 return {source,lines};
}
/** 읽은 곳의 끝(원문 글자 위치). */
export const readFrontier=(marks:ReadMarks)=>marks.read.reduce((m,[,b])=>Math.max(m,b),0);
/** 지금 읽을 줄: frontier 다음 글자가 있는 줄. */
export function lineAt(lines:PromptLine[],pos:number):number{
 if(!lines.length)return 0;
 for(let i=0;i<lines.length;i++)if(pos<lines[i].end)return i;
 return lines.length-1;
}
/** 한 줄의 칠하기 조각(읽은 낱말은 'read'). */
export function linePieces(line:PromptLine,marks:ReadMarks):Piece[]{
 const shift=(s:Span[]):Span[]=>s.filter(([a,b])=>b>line.start&&a<line.end).map(([a,b])=>[Math.max(0,a-line.start),Math.min(line.text.length,b-line.start)]);
 return readPieces(line.text,{read:shift(marks.read),slots:[],pct:0});
}
/** 읽는 양(units) → 원문 글자 위치. 시간에 맞춰 넘길 때 쓴다. */
export function positionForUnits(source:string,units:number):number{
 if(units<=0)return 0;
 let n=0;
 const words=source.match(/[A-Za-z0-9]+|[가-힣]|./gs)??[];let at=0;
 for(const w of words){
  n+=HANGUL.test(w)?1:/^[A-Za-z0-9]+$/.test(w)?Math.ceil(w.length/2):0;at+=w.length;
  if(n>=units)return at;
 }
 return source.length;
}
export const unitsBefore=(source:string,pos:number)=>speechUnits(source.slice(0,pos));
/** 시간에 맞춰 넘기기: 기준 위치(units)에서 흐른 시간만큼 앞으로. 멈춘 시간은 elapsedMs에 넣지 않는다. */
export function timedUnits(baseUnits:number,elapsedSinceBaseMs:number,spm:number):number{
 return baseUnits+Math.max(0,elapsedSinceBaseMs)/60000*spm;
}
/** 시간 모드의 칠하기: 위치까지 전부 읽은 것으로. */
export const marksUpTo=(pos:number):ReadMarks=>({read:pos>0?[[0,pos]]:[],slots:[],pct:0});

// ── 목소리 따라가기 → 시간 넘기기로 바꿀지 ──
export type FollowSignal={startedAt:number;lastResultAt:number|null;now:number;failed:boolean;pausedMs?:number};
/** 인식이 실패·종료됐거나, 녹화 중 SILENT_SWITCH_MS 넘게 결과가 없으면 true. 멈춘 시간은 빼고 잰다. */
export function shouldSwitchToTime(s:FollowSignal,silentMs=SILENT_SWITCH_MS):boolean{
 if(s.failed)return true;
 const since=s.lastResultAt??s.startedAt,wait=silentMs+(s.lastResultAt===null?FIRST_RESULT_GRACE_MS:0);
 return s.now-since-(s.pausedMs??0)>wait;
}

// ── 돌아보기 ──
export type HeardSegment={text:string;startMs:number;endMs:number};
/** 남은 군말. '그'·'저기'·'막'은 보통 말에도 쓰여서 세지 않는다. */
const FILLER=/^(음+|어+|으+음+|에+|엄+)[.…~,]*$/;
/** 조각 사이 1.2초 넘는 틈과 남은 군말("음", "어…")을 머뭇거림으로. 같은 초에 겹치면 하나만. */
export function findHesitations(segments:HeardSegment[],gapMs=HESITATION_GAP_MS,max=20):Hesitation[]{
 const segs=[...segments].filter(s=>Number.isFinite(s.startMs)&&Number.isFinite(s.endMs)).sort((a,b)=>a.startMs-b.startMs);
 const out:Hesitation[]=[];
 for(let i=0;i<segs.length;i++){
  const s=segs[i],word=s.text.trim();
  if(FILLER.test(word))out.push({atSec:Math.round(s.startMs/100)/10,kind:'filler',word});
  if(i>0){const gap=s.startMs-segs[i-1].endMs;if(gap>gapMs)out.push({atSec:Math.round(segs[i-1].endMs/100)/10,kind:'pause'})}
 }
 out.sort((a,b)=>a.atSec-b.atSec);
 const dedup:Hesitation[]=[];
 for(const h of out)if(!dedup.some(d=>Math.abs(d.atSec-h.atSec)<0.6))dedup.push(h);
 return dedup.slice(0,max);
}
/**
 * 빠뜨린 부분: readAloudMarks로 맞춘 뒤 읽지 않은 낱말이 이어진 곳(읽는 양 3 이상). 시각은 대략값:
 * 그 자리 앞까지의 읽는 양 비율 × 녹화 길이.
 */
export function findSkipped(source:string,heard:string,seconds:number,max=10):SkippedPart[]{
 if(!source.trim()||!heard.trim())return [];
 const marks=readAloudMarks(source,heard);
 const read=(a:number,b:number)=>marks.read.some(([x,y])=>a<y&&b>x);
 const words:{start:number;end:number}[]=[];const re=/\S+/g;let m:RegExpExecArray|null;
 while((m=re.exec(source)))words.push({start:m.index,end:m.index+m[0].length});
 const total=speechUnits(source)||1,out:SkippedPart[]=[];
 let run:{start:number;end:number}[]=[];
 const flush=()=>{
  if(!run.length)return;
  const a=run[0].start,b=run[run.length-1].end,text=source.slice(a,b);
  if(speechUnits(text)>=3){
   const trim=(t:string)=>t.replace(/[.,!?。…]+$/,'');
   const shown=run.length>4?trim(source.slice(a,run[3].end))+'…':trim(text);
   out.push({text:shown,atSec:Math.round(unitsBefore(source,a)/total*seconds)});
  }
  run=[];
 };
 for(const w of words){if(read(w.start,w.end))flush();else run.push(w)}
 flush();
 return out.slice(0,max);
}
/** 녹화가 끝난 뒤 돌아보기 숫자. 인식을 쓰지 못했으면 reason만. */
export function takeStats(input:{source:string;heard:string;segments:HeardSegment[];seconds:number;recognized:boolean;reason?:string;followMode:TakeStats['followMode']}):TakeStats{
 const heard=input.heard.trim();
 if(!input.recognized||!heard)return {recognized:false,reason:input.reason??(input.recognized?'목소리를 알아듣지 못했어요.':'음성 인식을 쓰지 못했어요.'),skipped:[],hesitations:[],followMode:input.followMode};
 const spm=syllablesPerMinute(heard,input.seconds);
 return {recognized:true,...(spm!==null?{spm}:{}),skipped:findSkipped(input.source,heard,input.seconds),hesitations:findHesitations(input.segments),followMode:input.followMode};
}

// ── 홈 숫자 ──
const local=(d:Date)=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const dayOf=(iso:string)=>local(new Date(iso));
/** 연속 연습 일수(오늘이나 어제까지 이어진 날), 오늘 찍은 수, 이번 주(월요일부터) 찍은 수. 날짜는 휴대폰 시간대. */
export function practiceStreak(takes:Pick<CreatorTake,'at'>[],now=new Date()):{days:number;today:number;week:number}{
 const days=new Set(takes.map(t=>dayOf(t.at)));
 const cur=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 if(!days.has(local(cur)))cur.setDate(cur.getDate()-1);
 let n=0;while(days.has(local(cur))){n++;cur.setDate(cur.getDate()-1)}
 const todayKey=local(now),monday=new Date(now.getFullYear(),now.getMonth(),now.getDate()-((now.getDay()+6)%7));
 return {days:n,today:takes.filter(t=>dayOf(t.at)===todayKey).length,week:takes.filter(t=>new Date(t.at)>=monday).length};
}
export function whenLabel(iso:string,now=new Date()):string{
 const d=new Date(iso),hm=`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
 const y=new Date(now.getFullYear(),now.getMonth(),now.getDate()-1);
 if(local(d)===local(now))return `오늘 ${hm}`;
 if(local(d)===local(y))return `어제 ${hm}`;
 return `${d.getMonth()+1}월 ${d.getDate()}일 ${hm}`;
}
export const mb=(bytes?:number)=>bytes&&bytes>0?Math.max(1,Math.round(bytes/1048576)):0;
export const takeStatus=(t:CreatorTake)=>t.upload?'올렸어요':t.kind==='follow'?'연습':'안 올림';

// ── 저장 값 읽기(믿지 않는다) ──
const str=(v:unknown,max:number):v is string=>typeof v==='string'&&v.length<=max;
const nonEmpty=(v:unknown,max:number):v is string=>str(v,max)&&!!v.trim();
const num=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
const iso=(v:unknown):v is string=>typeof v==='string'&&v.length<=40&&!Number.isNaN(Date.parse(v));
function cleanPart(v:unknown):ScriptPart|null{
 if(!v||typeof v!=='object')return null;const o=v as Record<string,unknown>;
 if(!nonEmpty(o.id,80)||!str(o.text,LIMITS.part))return null;
 return {id:o.id,text:o.text,...(nonEmpty(o.label,20)?{label:o.label}:{}),...(num(o.at,0,36000)?{at:o.at}:{})};
}
function cleanScript(v:unknown):CreatorScript|null{
 if(!v||typeof v!=='object')return null;const o=v as Record<string,unknown>;
 if(!nonEmpty(o.id,80)||!str(o.title,LIMITS.title)||(o.kind!=='mine'&&o.kind!=='follow')||!Array.isArray(o.parts)||!iso(o.createdAt))return null;
 const parts=o.parts.map(cleanPart).filter((p):p is ScriptPart=>!!p).slice(0,LIMITS.parts);
 const out:CreatorScript={id:o.id,title:o.title,kind:o.kind,parts,createdAt:o.createdAt,updatedAt:iso(o.updatedAt)?o.updatedAt:o.createdAt};
 if(str(o.notes,LIMITS.notes)&&o.notes)out.notes=o.notes;
 const s=o.source as Record<string,unknown>|undefined;
 if(s&&typeof s==='object'&&typeof s.videoId==='string'&&/^[A-Za-z0-9_-]{11}$/.test(s.videoId)&&(s.via==='captions'||s.via==='ai'))
  out.source={videoId:s.videoId,via:s.via,...(nonEmpty(s.title,200)?{title:s.title}:{}),...(num(s.originalSeconds,0,36000)?{originalSeconds:s.originalSeconds}:{})};
 if(out.kind==='follow'&&!out.source)return null; // 따라 하기는 원본이 있어야 한다(비공개 표시의 근거)
 return out;
}
function cleanTake(v:unknown):CreatorTake|null{
 if(!v||typeof v!=='object')return null;const o=v as Record<string,unknown>;
 if(!nonEmpty(o.id,80)||!nonEmpty(o.scriptId,80)||!str(o.scriptTitle,LIMITS.title)||(o.kind!=='mine'&&o.kind!=='follow')||!iso(o.at)||!num(o.seconds,0,3600)||!num(o.n,1,9999))return null;
 const st=(o.stats??{}) as Record<string,unknown>;
 const stats:TakeStats={recognized:st.recognized===true,
  skipped:Array.isArray(st.skipped)?st.skipped.filter((x:any)=>str(x?.text,300)&&num(x?.atSec,0,3600)).map((x:any)=>({text:x.text,atSec:x.atSec})).slice(0,10):[],
  hesitations:Array.isArray(st.hesitations)?st.hesitations.filter((x:any)=>num(x?.atSec,0,3600)&&(x?.kind==='pause'||x?.kind==='filler')).map((x:any)=>({atSec:x.atSec,kind:x.kind,...(str(x.word,20)&&x.word?{word:x.word}:{})})).slice(0,20):[],
  followMode:st.followMode==='time'||st.followMode==='manual'?st.followMode:'voice'};
 if(num(st.spm,1,2000))stats.spm=st.spm;
 if(nonEmpty(st.reason,200))stats.reason=st.reason;
 const out:CreatorTake={id:o.id,scriptId:o.scriptId,scriptTitle:o.scriptTitle,kind:o.kind,n:o.n,at:o.at,seconds:o.seconds,saved:o.saved===true,stats};
 if(num(o.sizeBytes,0,1e11))out.sizeBytes=o.sizeBytes;
 const u=o.upload as Record<string,unknown>|undefined;
 if(u&&iso(u.at)&&(u.visibility==='private'||u.visibility==='public')&&o.kind==='mine')out.upload={at:u.at,visibility:u.visibility};
 if(o.photosCleared===true)out.photosCleared=true;
 return out;
}
function cleanPrefs(v:unknown):CreatorPrefs{
 const o=(v&&typeof v==='object'?v:{}) as Record<string,unknown>;
 return {
  size:num(o.size,SIZE_RANGE.min,SIZE_RANGE.max)?Math.round(o.size):DEFAULT_PREFS.size,
  follow:o.follow==='manual'?'manual':'auto',
  countdown:o.countdown!==false,
  spm:num(o.spm,SPM_RANGE.min,SPM_RANGE.max)?Math.round(o.spm):DEFAULT_PREFS.spm,
 };
}
const unique=<T extends {id:string}>(xs:T[])=>{const seen=new Set<string>();return xs.filter(x=>!seen.has(x.id)&&(seen.add(x.id),true))};
/**
 * 저장된 값 → 상태. 깨진 값은 빈 상태, 틀린 줄은 버린다.
 * 옮기기: v0(대본 배열만 저장하던 시범 값)은 대본만 살린다. 모르는 큰 v는 빈 상태(새 앱이 쓴 값을 옛 앱이 덮지 않게 store가 막는다).
 */
export function parseCreatorState(raw:string|null):{state:CreatorState;readable:boolean}{
 if(raw===null)return {state:emptyState(),readable:true};
 let v:unknown;try{v=JSON.parse(raw)}catch{return {state:emptyState(),readable:false}}
 if(Array.isArray(v))return {state:{...emptyState(),scripts:unique(v.map(cleanScript).filter((s):s is CreatorScript=>!!s)).slice(0,LIMITS.scripts)},readable:true};
 if(!v||typeof v!=='object')return {state:emptyState(),readable:false};
 const o=v as Record<string,unknown>;
 if(o.v!==1)return {state:emptyState(),readable:false};
 const scripts=Array.isArray(o.scripts)?unique(o.scripts.map(cleanScript).filter((s):s is CreatorScript=>!!s)).slice(0,LIMITS.scripts):[];
 const takes=Array.isArray(o.takes)?unique(o.takes.map(cleanTake).filter((t):t is CreatorTake=>!!t)).slice(0,LIMITS.takes):[];
 return {state:{v:1,scripts,takes,prefs:cleanPrefs(o.prefs)},readable:true};
}

export {readAloudMarks};
export type {Piece,ReadMarks};
