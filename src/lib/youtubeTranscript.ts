// 배움 링크: 유튜브 자막을 기기에서 직접 가져온다(유튜브가 클라우드 IP를 막아 서버에서는 못 가져온다).
// 순서: 시청 페이지 → ytInitialPlayerResponse의 captionTracks → ko > en > 첫 번째 → timedtext(json3, 안 되면 xml) → 평문.
// 시청 페이지의 자막 주소가 빈 응답이면 Innertube(ANDROID) player 요청으로 한 번 더 찾는다.
// 파싱 함수는 모두 순수 함수라 jest에서 HTML·JSON 견본으로 시험한다(src/__tests__/youtubeTranscript.test.ts).

export type CaptionTrack={baseUrl:string;languageCode:string;kind?:string;name?:string};
export type TranscriptResult=
 |{ok:true;videoId:string;title:string;text:string;lang:string}
 |{ok:false;reason:'not_youtube'|'network'|'no_captions';videoId?:string;title?:string};
type FetchLike=(url:string,init?:{method?:string;headers?:Record<string,string>;body?:string})=>Promise<{ok:boolean;status:number;text:()=>Promise<string>}>;

const ID=/^[A-Za-z0-9_-]{11}$/;

/** youtu.be/ID, watch?v=ID, shorts/ID, live/ID, embed/ID (www·m·music 포함). 아니면 null. */
export function youtubeVideoId(input:string):string|null{
 let url:URL;
 try{url=new URL(/^https?:\/\//i.test(input.trim())?input.trim():`https://${input.trim()}`);}catch{return null;}
 const host=url.hostname.toLowerCase().replace(/^(www|m|music)\./,'');
 let id:string|null=null;
 if(host==='youtu.be')id=url.pathname.split('/')[1]??null;
 else if(host==='youtube.com'||host==='youtube-nocookie.com'){
  if(url.pathname==='/watch')id=url.searchParams.get('v');
  else{const m=url.pathname.match(/^\/(shorts|live|embed|v)\/([^/?#]+)/);id=m?m[2]:null;}
 }
 return id&&ID.test(id)?id:null;
}

/** marker 뒤 첫 '{'(또는 '[')부터 짝이 맞는 곳까지 잘라 JSON으로 읽는다. 문자열 안 괄호는 센다에서 뺀다. */
export function extractJsonAfter(source:string,marker:string|RegExp):unknown{
 const at=typeof marker==='string'?source.indexOf(marker):source.search(marker);
 if(at<0)return null;
 let start=-1;
 for(let i=at;i<source.length;i++){const ch=source[i];if(ch==='{'||ch==='['){start=i;break;}}
 if(start<0)return null;
 const open=source[start],close=open==='{'?'}':']';
 let depth=0,inString=false,escaped=false;
 for(let i=start;i<source.length;i++){
  const ch=source[i];
  if(inString){if(escaped)escaped=false;else if(ch==='\\')escaped=true;else if(ch==='"')inString=false;continue;}
  if(ch==='"'){inString=true;continue;}
  if(ch==='{'||ch==='[')depth++;
  else if(ch==='}'||ch===']'){depth--;if(depth===0){
   try{return JSON.parse(source.slice(start,i+1));}catch{return null;}
  }}
 }
 return null;
}

const asTracks=(raw:unknown):CaptionTrack[]=>Array.isArray(raw)?raw.filter((t):t is CaptionTrack=>!!t&&typeof t==='object'&&typeof (t as CaptionTrack).baseUrl==='string'&&typeof (t as CaptionTrack).languageCode==='string').map(t=>({baseUrl:t.baseUrl,languageCode:t.languageCode,...(t.kind?{kind:t.kind}:{}),...(typeof t.name==='object'&&t.name?{name:String((t.name as {simpleText?:string}).simpleText??'')}:{})})):[];

type PlayerResponse={videoDetails?:{title?:string};captions?:{playerCaptionsTracklistRenderer?:{captionTracks?:unknown}}};
export function tracksFromPlayer(player:unknown):CaptionTrack[]{
 return asTracks((player as PlayerResponse|null)?.captions?.playerCaptionsTracklistRenderer?.captionTracks);
}

/** 시청 페이지 HTML에서 제목·자막 목록·Innertube 키를 읽는다. */
export function parseWatchPage(html:string):{title:string;tracks:CaptionTrack[];apiKey?:string}{
 const player=extractJsonAfter(html,/ytInitialPlayerResponse\s*=\s*\{/) as PlayerResponse|null;
 let tracks=tracksFromPlayer(player);
 if(!tracks.length)tracks=asTracks(extractJsonAfter(html,'"captionTracks":'));
 let title=player?.videoDetails?.title?.trim()??'';
 if(!title){
  const meta=html.match(/<meta\s+name="title"\s+content="([^"]*)"/i)?.[1]??html.match(/<title>([^<]*)<\/title>/i)?.[1]??'';
  title=decodeEntities(meta).replace(/\s*-\s*YouTube\s*$/i,'').trim();
 }
 const apiKey=html.match(/"INNERTUBE_API_KEY"\s*:\s*"([A-Za-z0-9_-]+)"/)?.[1];
 return {title,tracks,...(apiKey?{apiKey}:{})};
}

/** ko(사람이 단 자막 먼저) > en > 첫 번째. */
export function pickTrack(tracks:CaptionTrack[]):CaptionTrack|null{
 if(!tracks.length)return null;
 const rank=(t:CaptionTrack)=>{const lang=t.languageCode.toLowerCase(),auto=t.kind==='asr'?1:0;return lang.startsWith('ko')?0+auto:lang.startsWith('en')?2+auto:4+auto;};
 return [...tracks].sort((a,b)=>rank(a)-rank(b))[0];
}

export function timedTextUrl(baseUrl:string,fmt:'json3'|'xml'):string{
 const [path,query='']=baseUrl.split('?');
 const params=query.split('&').filter(p=>p&&!/^fmt=/.test(p));
 if(fmt==='json3')params.push('fmt=json3');
 return `${path}?${params.join('&')}`;
}

const clean=(text:string)=>text.replace(/[​ ]/g,' ').replace(/\s+/g,' ').trim();

/** json3: events[].segs[].utf8. 한 이벤트가 한 줄. */
export function parseJson3(body:string):string{
 let data:unknown;try{data=JSON.parse(body);}catch{return '';}
 const events=(data as {events?:unknown})?.events;
 if(!Array.isArray(events))return '';
 const lines:string[]=[];
 for(const event of events){
  const segs=(event as {segs?:unknown})?.segs;
  if(!Array.isArray(segs))continue;
  const line=clean(segs.map(s=>typeof (s as {utf8?:unknown})?.utf8==='string'?(s as {utf8:string}).utf8:'').join(''));
  if(line&&line!==lines[lines.length-1])lines.push(line);
 }
 return lines.join('\n');
}

export function decodeEntities(text:string):string{
 return text.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|#39);/gi,(_m,code:string)=>{
  const k=code.toLowerCase();
  if(k==='amp')return '&';if(k==='lt')return '<';if(k==='gt')return '>';if(k==='quot')return '"';if(k==='apos'||k==='#39')return "'";
  const n=k.startsWith('#x')?parseInt(k.slice(2),16):parseInt(k.slice(1),10);
  return Number.isFinite(n)&&n>0&&n<0x110000?String.fromCodePoint(n):'';
 });
}

/** xml(timedtext 기본 <text>, srv3 <p>) → 평문. 한 번 이스케이프된 &amp;#39; 같은 것도 풀어 준다. */
export function parseTimedTextXml(body:string):string{
 const lines:string[]=[];
 const re=/<(text|p)\b[^>]*>([\s\S]*?)<\/\1>/gi;
 let m:RegExpExecArray|null;
 while((m=re.exec(body))){
  const line=clean(decodeEntities(decodeEntities(m[2].replace(/<[^>]+>/g,''))));
  if(line&&line!==lines[lines.length-1])lines.push(line);
 }
 return lines.join('\n');
}

const HEADERS={'Accept-Language':'ko-KR,ko;q=0.9,en;q=0.8','User-Agent':'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1'};

async function getText(fetchFn:FetchLike,url:string,init?:Parameters<FetchLike>[1]):Promise<string|null>{
 try{const res=await fetchFn(url,init);return res.ok?await res.text():null;}catch{return null;}
}

/** 자막 한 트랙: json3 먼저, 비면 xml. read가 빈 값이면 다음으로. */
async function trackRead<T>(fetchFn:FetchLike,track:CaptionTrack,read:CaptionReader<T>):Promise<T|null>{
 const base=track.baseUrl.startsWith('http')?track.baseUrl:`https://www.youtube.com${track.baseUrl}`;
 const json=await getText(fetchFn,timedTextUrl(base,'json3'),{headers:HEADERS});
 const fromJson=json?read.json(json):null;
 if(fromJson!==null&&!read.empty(fromJson))return fromJson;
 const xml=await getText(fetchFn,timedTextUrl(base,'xml'),{headers:HEADERS});
 const fromXml=xml?read.xml(xml):null;
 return fromXml!==null&&!read.empty(fromXml)?fromXml:null;
}
type CaptionReader<T>={json:(body:string)=>T;xml:(body:string)=>T;empty:(value:T)=>boolean};
const TEXT_READER:CaptionReader<string>={json:parseJson3,xml:parseTimedTextXml,empty:t=>!t};

/** 시청 페이지 자막 주소가 비어 올 때(유튜브 쪽 토큰 요구) Innertube ANDROID 응답의 자막 목록으로 다시 시도한다. */
async function innertubeTracks(fetchFn:FetchLike,videoId:string,apiKey?:string):Promise<{tracks:CaptionTrack[];title:string}>{
 const body=await getText(fetchFn,`https://www.youtube.com/youtubei/v1/player?prettyPrint=false${apiKey?`&key=${apiKey}`:''}`,{
  method:'POST',headers:{...HEADERS,'Content-Type':'application/json'},
  body:JSON.stringify({context:{client:{clientName:'ANDROID',clientVersion:'20.10.38',hl:'ko'}},videoId}),
 });
 if(!body)return {tracks:[],title:''};
 try{const player=JSON.parse(body) as PlayerResponse;return {tracks:tracksFromPlayer(player),title:player.videoDetails?.title?.trim()??''};}catch{return {tracks:[],title:''};}
}

type CaptionResult<T>={ok:true;videoId:string;title:string;value:T;lang:string}|{ok:false;reason:'not_youtube'|'network'|'no_captions';videoId?:string;title?:string};
async function fetchCaptions<T>(url:string,fetchFn:FetchLike,read:CaptionReader<T>):Promise<CaptionResult<T>>{
 const videoId=youtubeVideoId(url);
 if(!videoId)return {ok:false,reason:'not_youtube'};
 const html=await getText(fetchFn,`https://www.youtube.com/watch?v=${videoId}&hl=ko`,{headers:HEADERS});
 const page=html?parseWatchPage(html):{title:'',tracks:[] as CaptionTrack[]};
 let title=page.title;
 const first=pickTrack(page.tracks);
 if(first){
  const value=await trackRead(fetchFn,first,read);
  if(value!==null)return {ok:true,videoId,title,value,lang:first.languageCode};
 }
 const alt=await innertubeTracks(fetchFn,videoId,'apiKey' in page?page.apiKey:undefined);
 title||=alt.title;
 const second=pickTrack(alt.tracks);
 if(second){
  const value=await trackRead(fetchFn,second,read);
  if(value!==null)return {ok:true,videoId,title,value,lang:second.languageCode};
 }
 if(!html&&!alt.tracks.length&&!alt.title)return {ok:false,reason:'network',videoId};
 return {ok:false,reason:'no_captions',videoId,...(title?{title}:{})};
}

export async function fetchYouTubeTranscript(url:string,fetchFn:FetchLike=fetch as unknown as FetchLike):Promise<TranscriptResult>{
 const r=await fetchCaptions(url,fetchFn,TEXT_READER);
 if(!r.ok)return r;
 return {ok:true,videoId:r.videoId,title:r.title,text:r.value,lang:r.lang};
}

// ── 11/19 유튜버 연습: 시각이 붙은 자막 줄(따라 읽을 대본에 0:04 같은 시각을 보여 준다) ──
export type TimedCaptionLine={start:number;text:string};
export type TimedTranscriptResult=
 |{ok:true;videoId:string;title:string;lines:TimedCaptionLine[];lang:string}
 |{ok:false;reason:'not_youtube'|'network'|'no_captions';videoId?:string;title?:string};
/** json3: events[].tStartMs + segs. 같은 줄이 이어지면 하나만. start는 초. */
export function parseJson3Timed(body:string):TimedCaptionLine[]{
 let data:unknown;try{data=JSON.parse(body);}catch{return [];}
 const events=(data as {events?:unknown})?.events;
 if(!Array.isArray(events))return [];
 const out:TimedCaptionLine[]=[];
 for(const event of events){
  const segs=(event as {segs?:unknown})?.segs;
  if(!Array.isArray(segs))continue;
  const text=clean(segs.map(s=>typeof (s as {utf8?:unknown})?.utf8==='string'?(s as {utf8:string}).utf8:'').join(''));
  const ms=Number((event as {tStartMs?:unknown}).tStartMs);
  if(text&&text!==out[out.length-1]?.text)out.push({start:Number.isFinite(ms)&&ms>=0?Math.round(ms/100)/10:0,text});
 }
 return out;
}
/** xml: <text start="1.2"> 또는 <p t="1200">. */
export function parseTimedTextXmlTimed(body:string):TimedCaptionLine[]{
 const out:TimedCaptionLine[]=[];
 const re=/<(text|p)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
 let m:RegExpExecArray|null;
 while((m=re.exec(body))){
  const text=clean(decodeEntities(decodeEntities(m[3].replace(/<[^>]+>/g,''))));
  const sec=m[2].match(/\bstart="([\d.]+)"/)?.[1],ms=m[2].match(/\bt="(\d+)"/)?.[1];
  const start=sec!==undefined?Number(sec):ms!==undefined?Number(ms)/1000:0;
  if(text&&text!==out[out.length-1]?.text)out.push({start:Number.isFinite(start)?Math.round(start*10)/10:0,text});
 }
 return out;
}
const TIMED_READER:CaptionReader<TimedCaptionLine[]>={json:parseJson3Timed,xml:parseTimedTextXmlTimed,empty:l=>!l.length};
/** fetchYouTubeTranscript와 같은 순서로 찾되, 줄마다 시작 시각을 남긴다. */
export async function fetchYouTubeTimedTranscript(url:string,fetchFn:FetchLike=fetch as unknown as FetchLike):Promise<TimedTranscriptResult>{
 const r=await fetchCaptions(url,fetchFn,TIMED_READER);
 if(!r.ok)return r;
 return {ok:true,videoId:r.videoId,title:r.title,lines:r.value,lang:r.lang};
}
