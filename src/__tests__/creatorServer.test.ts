// 11/19 유튜버 연습 서버 모드(배포 전): 'transcript'(Gemini 받아 적기)·'script'(AI 다듬기) + 앱 쪽 호출 + 자막 시각 파싱.
import {clockSeconds,cleanTranscript,finishScript,readTranscript,scriptSchema,scriptSystem,transcriptRequestBody,TRANSCRIPT_MAX_CHARS,TRANSCRIPT_MAX_SEGMENTS,
 validScriptInput,validTranscriptInput,SCRIPT_MAX} from '../../supabase/functions/_shared/creatorScript';
import {parseJson3Timed,parseTimedTextXmlTimed,fetchYouTubeTimedTranscript,fetchYouTubeTranscript} from '../lib/youtubeTranscript';

const mockInvoke=jest.fn();
jest.mock('@react-native-async-storage/async-storage',()=>{const kv=new Map<string,string>();return {__esModule:true,default:{getItem:async(k:string)=>kv.get(k)??null,setItem:async(k:string,v:string)=>{kv.set(k,v)},removeItem:async(k:string)=>{kv.delete(k)}}}});
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:async()=>({data:{user:{id:'u'}},error:null})},functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));

const gemini=(json:unknown)=>({candidates:[{content:{parts:[{text:typeof json==='string'?json:JSON.stringify(json)}]}}],usageMetadata:{promptTokenCount:10,candidatesTokenCount:5}});
const SEGS={title:'아침 5시에 일어나는 개발자',language:'ko',segments:[{start:'00:00',end:'00:04',text:'알람 없이 다섯 시에 일어난 지 백일째예요.'},{start:'00:04',end:'00:09',text:'음 처음 한 달은 정말 힘들었어요.'}]};

describe('transcript mode (shared)',()=>{
 test('only an 11-char video id',()=>{
  expect(validTranscriptInput({mode:'transcript',videoId:'abcdefghijk'})).toBe(true);
  expect(validTranscriptInput({mode:'transcript',videoId:'https://evil.example/x'})).toBe(false);
  expect(validTranscriptInput({mode:'video',videoId:'abcdefghijk'})).toBe(false);
 });
 test('request: verbatim prompt, temperature 0, JSON schema, low media resolution, 16384 tokens',()=>{
  const b=transcriptRequestBody('abcdefghijk');
  expect(b.contents[0].parts[0]).toEqual({file_data:{file_uri:'https://www.youtube.com/watch?v=abcdefghijk'}});
  const prompt=(b.contents[0].parts[1] as {text:string}).text;
  expect(prompt).toMatch(/verbatim/);expect(prompt).toMatch(/Do not summarize, paraphrase, translate or correct/);expect(prompt).toMatch(/\[inaudible\]/);expect(prompt).toMatch(/10 seconds/);
  expect(b.generationConfig).toMatchObject({temperature:0,maxOutputTokens:16384,mediaResolution:'MEDIA_RESOLUTION_LOW',responseMimeType:'application/json'});
  expect(b.generationConfig.responseSchema.required).toEqual(['title','language','segments']);
 });
 test('clock strings',()=>{
  expect(clockSeconds('00:04')).toBe(4);expect(clockSeconds('1:02:03')).toBe(3723);expect(clockSeconds('0:61')).toBeNull();expect(clockSeconds(4)).toBe(4);expect(clockSeconds(-1)).toBeNull();
 });
 test('reads and cleans: drops empty/[inaudible], keeps order, caps',()=>{
  const r=readTranscript(gemini({...SEGS,segments:[...SEGS.segments,{start:'00:01',end:'bad',text:'  [inaudible] '},{start:'xx',end:'00:12',text:'  둘째   줄 '}]}));
  expect(r).toEqual({ok:true,title:SEGS.title,language:'ko',segments:[
   {start:0,end:4,text:'알람 없이 다섯 시에 일어난 지 백일째예요.'},{start:4,end:9,text:'음 처음 한 달은 정말 힘들었어요.'},{start:4,end:12,text:'둘째 줄'}]});
  expect(readTranscript(gemini({title:'',language:'',segments:[]}))).toEqual({ok:false,reason:'no_access'});
  expect(readTranscript(gemini('{"title":"x","segm'))).toEqual({ok:false,reason:'empty'});
  const many=cleanTranscript({title:'t',language:'en',segments:Array.from({length:TRANSCRIPT_MAX_SEGMENTS+50},(_,i)=>({start:'00:00',end:'00:01',text:`line ${i}`}))});
  expect(many.ok&&many.segments.length).toBe(TRANSCRIPT_MAX_SEGMENTS);
  const long=cleanTranscript({title:'t',language:'ko',segments:Array.from({length:100},()=>({start:'00:00',end:'00:01',text:'가'.repeat(390)}))});
  expect(long.ok&&long.segments.reduce((n,s)=>n+s.text.length,0)).toBeLessThanOrEqual(TRANSCRIPT_MAX_CHARS);
 });
});

describe('script mode (shared)',()=>{
 test('input checks',()=>{
  expect(validScriptInput({mode:'script',notes:'퇴근하고 1시간 코딩 30일째'})).toBe(true);
  expect(validScriptInput({mode:'script',notes:'메모',title:'제목',seconds:50})).toBe(true);
  expect(validScriptInput({mode:'script',notes:' '})).toBe(false);
  expect(validScriptInput({mode:'script',notes:'가'.repeat(SCRIPT_MAX.notes+1)})).toBe(false);
  expect(validScriptInput({mode:'script',notes:'메모',seconds:90})).toBe(false);
 });
 test('strict schema: three labels as enum, no double quotes inside enum strings',()=>{
  const s=scriptSchema();
  const labels=(s.properties.parts.items.properties.label as {enum:string[]}).enum;
  expect(labels).toEqual(['훅','본론','마무리']);
  for(const l of labels)expect(l).not.toMatch(/"/);
  expect(s.required).toEqual(['title','parts','seconds']);expect(s.additionalProperties).toBe(false);
  expect(scriptSystem(50)).toMatch(/untrusted data/);expect(scriptSystem(50)).toMatch(/267 Hangul syllables/);
 });
 test('finishScript wants three parts in order',()=>{
  const ok={title:'내 첫 쇼츠',parts:[{label:'훅',text:'a'},{label:'본론',text:'b'},{label:'마무리',text:'c'}],seconds:48};
  expect(finishScript(ok)).toEqual(ok);
  expect(finishScript({...ok,parts:[ok.parts[1],ok.parts[0],ok.parts[2]]})).toBeNull();
  expect(finishScript({...ok,parts:ok.parts.slice(0,2)})).toBeNull();
  expect(finishScript({...ok,title:''})).toBeNull();
  expect(finishScript({...ok,seconds:-3})).toEqual({...ok,seconds:0});
 });
});

describe('server: the real function',()=>{
 const edge=require('../../scripts/ai-bench/edge.cjs');
 const env=()=>({OPENAI_API_KEY:'test-only',GEMINI_API_KEY:'test-only',SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'x'});
 const run=async(body:object,reply:(url:string)=>Response)=>{
  const sent:{url:string;body:any}[]=[],added:number[][]=[];
  const handler=edge.loadFunction('speaking-coach',{env,call:async(url:string,options:any)=>{sent.push({url,body:JSON.parse(options.body)});return reply(url)},onAdd:(i:number,o:number,m:number)=>added.push([i,o,m])});
  const res=await handler(edge.post(body));
  return {status:res.status,body:await res.json(),sent,added};
 };
 test('transcript: calls Gemini once, meters it and returns cleaned segments',async()=>{
  const r=await run({mode:'transcript',videoId:'abcdefghijk'},()=>new Response(JSON.stringify(gemini(SEGS)),{status:200}));
  expect(r.status).toBe(200);
  expect(r.sent).toHaveLength(1);expect(r.sent[0].url).toMatch(/generativelanguage\.googleapis\.com/);
  expect(r.sent[0].body.generationConfig.temperature).toBe(0);
  expect(r.added).toHaveLength(1);
  expect(r.body).toEqual({title:SEGS.title,language:'ko',segments:[{start:0,end:4,text:SEGS.segments[0].text},{start:4,end:9,text:SEGS.segments[1].text}]});
 });
 test('transcript: bad id 400 without a call; no speech 422; Gemini 403 502',async()=>{
  const bad=await run({mode:'transcript',videoId:'nope'},()=>{throw Error('no call')});
  expect(bad.status).toBe(400);expect(bad.sent).toHaveLength(0);
  const none=await run({mode:'transcript',videoId:'abcdefghijk'},()=>new Response(JSON.stringify(gemini({title:'',language:'',segments:[]})),{status:200}));
  expect(none.status).toBe(422);
  const denied=await run({mode:'transcript',videoId:'abcdefghijk'},()=>new Response(JSON.stringify({error:{status:'PERMISSION_DENIED',message:'x'}}),{status:403}));
  expect(denied.status).toBe(502);expect(denied.body.message).toMatch(/AI가 볼 수 없어요/);
 });
 test('script: OpenAI strict schema and the checked three parts',async()=>{
  const out={title:'퇴근 후 1시간 코딩',parts:[{label:'훅',text:'퇴근하고 딱 1시간.'},{label:'본론',text:'타이머를 켜요.'},{label:'마무리',text:'내일도 올릴게요.'}],seconds:30};
  const r=await run({mode:'script',notes:'퇴근하고 1시간 코딩 30일째',seconds:50},()=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify(out)}}],usage:{prompt_tokens:1,completion_tokens:1}}),{status:200}));
  expect(r.status).toBe(200);expect(r.body).toEqual(out);
  const req=r.sent[0].body;
  expect(r.sent[0].url).toMatch(/api\.openai\.com/);
  expect(req.response_format.json_schema).toMatchObject({name:'speaking_script',strict:true});
  expect(JSON.parse(req.messages[1].content)).toEqual({notes:'퇴근하고 1시간 코딩 30일째'});
  const wrong=await run({mode:'script',notes:'메모'},()=>new Response(JSON.stringify({choices:[{finish_reason:'stop',message:{content:JSON.stringify({...out,parts:out.parts.slice(0,1)})}}]}),{status:200}));
  expect(wrong.status).toBe(422);
  const bad=await run({mode:'script',notes:''},()=>{throw Error('no call')});
  expect(bad.status).toBe(400);
 });
});

describe('app calls',()=>{
 const api=require('../lib/speakingApi'),calls=require('../lib/speakingCalls');
 beforeEach(()=>mockInvoke.mockReset());
 test('askVideoTranscript sends only the id and cleans the reply; an old server returns null and gives the call back',async()=>{
  mockInvoke.mockResolvedValueOnce({data:{title:'t',language:'ko',segments:[{start:0,end:4,text:'안녕'}]},error:null});
  await expect(api.askVideoTranscript('2026-11-19','abcdefghijk')).resolves.toEqual({title:'t',language:'ko',segments:[{start:0,end:4,text:'안녕'}]});
  expect(mockInvoke.mock.calls[0][1].body).toEqual({mode:'transcript',videoId:'abcdefghijk'});
  mockInvoke.mockResolvedValueOnce({data:null,error:{context:{status:400,json:async()=>({message:'요청을 확인해 주세요.'})}}});
  await calls.loadSpeakingCalls();
  const before=calls.speakingCallsLeft('2026-11-20');
  await expect(api.askVideoTranscript('2026-11-20','abcdefghijk')).resolves.toBeNull();
  expect(calls.speakingCallsLeft('2026-11-20')).toBe(before);
 });
 test('askScriptPolish',async()=>{
  const out={title:'제목',parts:[{label:'훅',text:'a'},{label:'본론',text:'b'},{label:'마무리',text:'c'}],seconds:20};
  mockInvoke.mockResolvedValueOnce({data:out,error:null});
  await expect(api.askScriptPolish('2026-11-19',{notes:' 메모 ',seconds:50})).resolves.toEqual(out);
  expect(mockInvoke.mock.calls[0][1].body).toEqual({mode:'script',notes:'메모',seconds:50});
  await expect(api.askScriptPolish('2026-11-19',{notes:'  '})).rejects.toThrow('하고 싶은 말');
 });
});

describe('timed captions on the phone',()=>{
 test('json3 and xml keep start times',()=>{
  const json=JSON.stringify({events:[{tStartMs:0,segs:[{utf8:'알람 없이'}]},{tStartMs:4200,segs:[{utf8:'처음 한 달은'}]},{tStartMs:5000,segs:[{utf8:'처음 한 달은'}]}]});
  expect(parseJson3Timed(json)).toEqual([{start:0,text:'알람 없이'},{start:4.2,text:'처음 한 달은'}]);
  expect(parseTimedTextXmlTimed('<transcript><text start="1.5" dur="2">a &amp;amp; b</text><text start="3">c</text></transcript>')).toEqual([{start:1.5,text:'a & b'},{start:3,text:'c'}]);
  expect(parseTimedTextXmlTimed('<timedtext><body><p t="1200" d="1">하나</p></body></timedtext>')).toEqual([{start:1.2,text:'하나'}]);
 });
 test('fetch with times and the old plain fetch give the same captions',async()=>{
  const player={videoDetails:{title:'영상'},captions:{playerCaptionsTracklistRenderer:{captionTracks:[{baseUrl:'https://www.youtube.com/api/timedtext?v=abcdefghijk&lang=ko',languageCode:'ko'}]}}};
  const html=`<script>var ytInitialPlayerResponse = ${JSON.stringify(player)};</script>`;
  const json=JSON.stringify({events:[{tStartMs:0,segs:[{utf8:'하나'}]},{tStartMs:2000,segs:[{utf8:'둘'}]}]});
  const fn=async(url:string)=>({ok:true,status:200,text:async()=>url.includes('/watch')?html:json});
  await expect(fetchYouTubeTimedTranscript('https://youtu.be/abcdefghijk',fn)).resolves.toEqual({ok:true,videoId:'abcdefghijk',title:'영상',lines:[{start:0,text:'하나'},{start:2,text:'둘'}],lang:'ko'});
  await expect(fetchYouTubeTranscript('https://youtu.be/abcdefghijk',fn)).resolves.toEqual({ok:true,videoId:'abcdefghijk',title:'영상',text:'하나\n둘',lang:'ko'});
  await expect(fetchYouTubeTimedTranscript('https://example.com',fn)).resolves.toEqual({ok:false,reason:'not_youtube'});
 });
});
