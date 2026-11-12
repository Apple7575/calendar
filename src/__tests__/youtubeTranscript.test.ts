import {decodeEntities,extractJsonAfter,fetchYouTubeTranscript,parseJson3,parseTimedTextXml,parseWatchPage,pickTrack,timedTextUrl,youtubeVideoId} from '../lib/youtubeTranscript';

const ID='dQw4w9WgXcQ';
const player={
 videoDetails:{title:'습관을 바꾸는 3가지 방법 {중괄호} "따옴표"'},
 captions:{playerCaptionsTracklistRenderer:{captionTracks:[
  {baseUrl:'https://www.youtube.com/api/timedtext?v=x&lang=en&fmt=srv3',languageCode:'en',name:{simpleText:'English'}},
  {baseUrl:'https://www.youtube.com/api/timedtext?v=x&lang=ko&kind=asr',languageCode:'ko',kind:'asr'},
 ]}},
};
const html=`<html><head><title>습관 - YouTube</title></head><body><script>var ytInitialPlayerResponse = ${JSON.stringify(player)};var meta = {};</script>
<script>ytcfg.set({"INNERTUBE_API_KEY":"AIzaTestKey_123"});</script></body></html>`;
const json3=JSON.stringify({events:[{tStartMs:0},{segs:[{utf8:'작은 습관부터'},{utf8:' 시작해요'}]},{segs:[{utf8:'\n'}]},{segs:[{utf8:'환경을 바꾸세요'}]}]});
const xml='<?xml version="1.0"?><transcript><text start="0" dur="1">I&amp;#39;m here</text><text start="1" dur="1">Tom &amp;amp; Jerry</text></transcript>';

describe('youtubeVideoId',()=>{
 test.each([
  [`https://www.youtube.com/watch?v=${ID}&t=10s`,ID],
  [`https://youtu.be/${ID}?si=abc`,ID],
  [`https://youtube.com/shorts/${ID}`,ID],
  [`https://m.youtube.com/watch?v=${ID}`,ID],
  [`youtube.com/live/${ID}`,ID],
  [`https://www.youtube.com/embed/${ID}`,ID],
  ['https://www.instagram.com/p/abc/',null],
  ['https://youtube.com/watch?v=short',null],
  ['not a url',null],
 ])('%s',(url,id)=>expect(youtubeVideoId(url)).toBe(id));
});

test('reads title, caption tracks and api key from the watch page, braces inside strings included',()=>{
 const page=parseWatchPage(html);
 expect(page.title).toBe(player.videoDetails.title);
 expect(page.tracks.map(t=>t.languageCode)).toEqual(['en','ko']);
 expect(page.tracks[0].baseUrl).toContain('&lang=en');
 expect(page.apiKey).toBe('AIzaTestKey_123');
});

test('falls back to a bare captionTracks array and the <title> tag',()=>{
 const bare=`<title>영상 &amp; 제목 - YouTube</title><script>{"captionTracks":[{"baseUrl":"/api/timedtext?v=1","languageCode":"ja"}],"x":1}</script>`;
 const page=parseWatchPage(bare);
 expect(page.title).toBe('영상 & 제목');
 expect(page.tracks).toEqual([{baseUrl:'/api/timedtext?v=1',languageCode:'ja'}]);
 expect(parseWatchPage('<html>nothing</html>').tracks).toEqual([]);
 expect(extractJsonAfter('x = {"a":',/x = \{/)).toBeNull();
});

test('prefers Korean, then English, then the first track; manual over automatic',()=>{
 const t=(languageCode:string,kind?:string)=>({baseUrl:languageCode+(kind??''),languageCode,...(kind?{kind}:{})});
 expect(pickTrack([t('en'),t('ko','asr')])?.languageCode).toBe('ko');
 expect(pickTrack([t('ko','asr'),t('ko')])?.kind).toBeUndefined();
 expect(pickTrack([t('ja'),t('en','asr')])?.languageCode).toBe('en');
 expect(pickTrack([t('ja'),t('fr')])?.languageCode).toBe('ja');
 expect(pickTrack([])).toBeNull();
});

test('timedtext url swaps the format',()=>{
 expect(timedTextUrl('https://y/api/timedtext?v=x&fmt=srv3&lang=ko','json3')).toBe('https://y/api/timedtext?v=x&lang=ko&fmt=json3');
 expect(timedTextUrl('https://y/api/timedtext?v=x&fmt=srv3','xml')).toBe('https://y/api/timedtext?v=x');
});

test('json3 and xml become plain lines',()=>{
 expect(parseJson3(json3)).toBe('작은 습관부터 시작해요\n환경을 바꾸세요');
 expect(parseJson3('not json')).toBe('');
 expect(parseTimedTextXml(xml)).toBe("I'm here\nTom & Jerry");
 expect(parseTimedTextXml('<timedtext><body><p t="0"><s>Hello</s><s> world</s></p></body></timedtext>')).toBe('Hello world');
 expect(decodeEntities('&#54620;&#xAE00;')).toBe('한글');
});

type Call={url:string;init?:{method?:string;body?:string}};
function fakeFetch(routes:(call:Call)=>{ok?:boolean;body:string}|null){
 const calls:Call[]=[];
 const fn=jest.fn(async(url:string,init?:Call['init'])=>{calls.push({url,init});const r=routes({url,init});if(!r)throw new Error('offline');return {ok:r.ok??true,status:r.ok===false?500:200,text:async()=>r.body};});
 return {fn,calls};
}

test('fetches the Korean track as json3 and returns its text with the title',async()=>{
 const {fn,calls}=fakeFetch(({url})=>url.includes('/watch')?{body:html}:url.includes('fmt=json3')?{body:json3}:null);
 await expect(fetchYouTubeTranscript(`https://youtu.be/${ID}`,fn)).resolves.toEqual({ok:true,videoId:ID,title:player.videoDetails.title,text:'작은 습관부터 시작해요\n환경을 바꾸세요',lang:'ko'});
 expect(calls[1].url).toContain('lang=ko');
});

test('empty json3 falls back to xml',async()=>{
 const {fn}=fakeFetch(({url})=>url.includes('/watch')?{body:html}:url.includes('fmt=json3')?{body:''}:url.includes('timedtext')?{body:xml}:null);
 const r=await fetchYouTubeTranscript(`https://www.youtube.com/watch?v=${ID}`,fn);
 expect(r.ok&&r.text).toBe("I'm here\nTom & Jerry");
});

test('when the page tracks give nothing, asks the Innertube player once more',async()=>{
 const android={videoDetails:{title:'다른 제목'},captions:{playerCaptionsTracklistRenderer:{captionTracks:[{baseUrl:'https://www.youtube.com/api/timedtext?v=y&lang=en',languageCode:'en'}]}}};
 const {fn,calls}=fakeFetch(({url})=>url.includes('/watch')?{body:html}:url.includes('youtubei/v1/player')?{body:JSON.stringify(android)}:url.includes('v=y')&&url.includes('fmt=json3')?{body:json3}:url.includes('timedtext')?{body:''}:null);
 const r=await fetchYouTubeTranscript(`https://youtube.com/shorts/${ID}`,fn);
 expect(r).toMatchObject({ok:true,lang:'en',title:player.videoDetails.title});
 const post=calls.find(c=>c.url.includes('youtubei'))!;
 expect(post.url).toContain('key=AIzaTestKey_123');
 expect(JSON.parse(post.init!.body!)).toMatchObject({videoId:ID,context:{client:{clientName:'ANDROID'}}});
});

test('no captions anywhere says so and keeps the title; offline says network; other sites are not YouTube',async()=>{
 const noCaps=`<script>var ytInitialPlayerResponse = {"videoDetails":{"title":"자막 없음"}};</script>`;
 const a=fakeFetch(({url})=>url.includes('/watch')?{body:noCaps}:url.includes('youtubei')?{body:'{}'}:null);
 await expect(fetchYouTubeTranscript(`https://youtu.be/${ID}`,a.fn)).resolves.toEqual({ok:false,reason:'no_captions',videoId:ID,title:'자막 없음'});
 const b=fakeFetch(()=>null);
 await expect(fetchYouTubeTranscript(`https://youtu.be/${ID}`,b.fn)).resolves.toEqual({ok:false,reason:'network',videoId:ID});
 await expect(fetchYouTubeTranscript('https://instagram.com/p/x',b.fn)).resolves.toEqual({ok:false,reason:'not_youtube'});
 expect(b.fn).toHaveBeenCalledTimes(2);
});
