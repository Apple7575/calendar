// 11/16 질문 읽어 주기: 서버 mode 'speak' 검사, 앱 호출(옛 서버·실패는 조용히 null), 캐시 이름·정리, 재생(마이크를 열면 멈춤).
import {checkSpeakInput,speakBody,speakLanguage,speakMicros,SPEAK_MAX,SPEAK_VOICES,UNKNOWN_MODE_MESSAGE} from '../../supabase/functions/_shared/speakingSpeech';
import {createQuestionVoice,pruneQuestionVoices,questionVoiceName,questionVoiceUri,QV_MAX_BYTES,QV_MAX_FILES} from '../lib/questionVoice';
import {claimStudyAudio} from '../lib/studyAudioFocus';
import {emptyArchive,parseArchive,readsQuestion} from '../lib/speakingArchive';
const fs=require('fs'),path=require('path');
const source=fs.readFileSync(path.join(__dirname,'../../supabase/functions/speaking-coach/index.ts'),'utf8') as string;

const mockInvoke=jest.fn();
const mockFiles=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../lib/supabase',()=>({supabase:{functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));
jest.mock('expo-file-system/legacy',()=>({
 cacheDirectory:'file:///cache/',EncodingType:{Base64:'base64'},
 getInfoAsync:async(p:string)=>mockFiles.has(p)?{exists:true,size:mockFiles.get(p)!.length,modificationTime:1}:{exists:false},
 makeDirectoryAsync:async()=>{},readDirectoryAsync:async()=>[...mockFiles.keys()].map(k=>k.split('/').pop()),
 writeAsStringAsync:async(p:string,v:string)=>{mockFiles.set(p,v)},deleteAsync:async(p:string)=>{mockFiles.delete(p)},
}));
const api=()=>{let a:typeof import('../lib/speakingApi');jest.isolateModules(()=>{a=require('../lib/speakingApi')});return a!};
const MP3='A'.repeat(200);
const httpError=(status:number,message?:string)=>({data:null,error:{context:{status,json:async()=>message?{message}:{}}}});
const flush=()=>new Promise(r=>setTimeout(r,0));
beforeEach(()=>{mockInvoke.mockReset();mockFiles.clear()});

describe('server mode speak',()=>{
 test('input: text required, at most 400 chars (413), known language only; never the unknown-mode message',()=>{
  expect(checkSpeakInput({mode:'speak',text:'질문입니다',language:'ko-KR'})).toBeNull();
  expect(checkSpeakInput({mode:'speak',text:'질문'})).toBeNull();
  expect(checkSpeakInput({mode:'speak',text:'x'.repeat(SPEAK_MAX)})).toBeNull();
  expect(checkSpeakInput({mode:'speak',text:'x'.repeat(SPEAK_MAX+1)})).toEqual({status:413,message:'질문이 너무 길어요.'});
  for(const bad of [{},{text:''},{text:'   '},{text:3},{text:'a',language:'fr-FR'}]){const r=checkSpeakInput(bad);expect(r?.status).toBe(400);expect(r?.message).not.toBe(UNKNOWN_MODE_MESSAGE)}
 });
 test('voice per language: gpt-4o-mini-tts mp3, interviewer tone, speed 1 (0.9·0.95 crackle), Japanese slower by instructions',()=>{
  for(const l of ['ko-KR','ja-JP','en-US'] as const){const b=speakBody(' 질문 ',l);expect(b).toMatchObject({model:'gpt-4o-mini-tts',response_format:'mp3',input:'질문'});expect(['marin','cedar']).toContain(b.voice);expect(b.speed).toBe(1)}
  expect(SPEAK_VOICES['ja-JP'].instructions).toContain('N3');expect(SPEAK_VOICES['ja-JP'].instructions).toContain('ゆっくり');
  expect(SPEAK_VOICES['ko-KR'].instructions).toContain('면접관');expect(SPEAK_VOICES['en-US'].instructions).toContain('US English');
  expect(speakLanguage(undefined)).toBe('ko-KR');expect(speakBody('q',undefined).instructions).toBe(SPEAK_VOICES['ko-KR'].instructions);
  expect(speakMicros(' abc ')).toBe(150);
 });
 test('index: speak is handled after login (401 first), metered, and returns {audio}',()=>{
  const auth=source.indexOf("return reply({message:'계정에 다시 로그인해 주세요.'},401)"),speak=source.indexOf("input?.mode==='speak'"),unknown=source.indexOf("if(!Object.prototype.hasOwnProperty.call(schemas,mode))");
  expect(auth).toBeGreaterThan(0);expect(speak).toBeGreaterThan(auth);expect(unknown).toBeGreaterThan(speak);
  const branch=source.slice(speak,unknown);
  expect(branch).toContain('checkSpeakInput(input)');expect(branch).toContain("meterFor(user.id,'speaking-coach')");expect(branch).toContain('meter.add(');
  expect(branch).toContain('/v1/audio/speech');expect(branch).toContain('reply({audio})');
  expect(source).toContain(`reply({message:'${UNKNOWN_MODE_MESSAGE}'},400)`);
 });
});

// The real function with fake login, meter and OpenAI (scripts/ai-bench/edge.cjs): what goes out and what comes back.
describe('speaking-coach mode speak (real function)',()=>{
 const edge=require('../../scripts/ai-bench/edge.cjs');
 const env=()=>({OPENAI_API_KEY:'test-only',SUPABASE_URL:'https://test.invalid',SUPABASE_ANON_KEY:'x',SUPABASE_SERVICE_ROLE_KEY:'x'});
 const run=async(body:object,{status=200,headers}:{status?:number;headers?:Record<string,string>}={})=>{
  const sent:{url:string;body:any}[]=[],added:number[][]=[];
  const handler=edge.loadFunction('speaking-coach',{env,onAdd:(...a:number[])=>{added.push(a)},call:async(url:string,options:any)=>{sent.push({url,body:JSON.parse(options.body)});return new Response(new Uint8Array([73,68,51,4,0,0]),{status,headers:{'Content-Type':'audio/mpeg'}})}});
  const req=headers?new Request('https://bench.invalid',{method:'POST',headers,body:JSON.stringify(body)}):edge.post(body);
  const res=await handler(req);
  return {status:res.status,json:await res.json(),sent,added};
 };
 test('sends only the question text to /v1/audio/speech and returns base64 mp3, counted once',async()=>{
  const r=await run({mode:'speak',text:' 週末は何をしますか。 ',language:'ja-JP'});
  expect(r.status).toBe(200);expect(r.json).toEqual({audio:Buffer.from([73,68,51,4,0,0]).toString('base64')});
  expect(r.sent).toHaveLength(1);expect(r.sent[0].url).toBe('https://api.openai.com/v1/audio/speech');
  expect(r.sent[0].body).toEqual(speakBody('週末は何をしますか。','ja-JP'));
  const n='週末は何をしますか。'.length;expect(r.added).toEqual([[n,0,n*50]]);
 });
 test('too long → 413, empty → 400, nothing sent and nothing counted',async()=>{
  const long=await run({mode:'speak',text:'x'.repeat(SPEAK_MAX+1)});expect(long.status).toBe(413);expect(long.json.message).toBe('질문이 너무 길어요.');
  const empty=await run({mode:'speak',text:''});expect(empty.status).toBe(400);
  expect(long.sent.length+empty.sent.length).toBe(0);expect(long.added.length+empty.added.length).toBe(0);
 });
 test('no login → 401 before anything; OpenAI failure → 502 and not counted',async()=>{
  const anon=await run({mode:'speak',text:'질문'},{headers:{'Content-Type':'application/json'}});expect(anon.status).toBe(401);expect(anon.sent).toHaveLength(0);
  const down=await run({mode:'speak',text:'질문'},{status:500});expect(down.status).toBe(502);expect(down.added).toHaveLength(0);
 });
});

describe('askQuestionSpeech',()=>{
 test('sends only the question text and language, returns the mp3',async()=>{
  mockInvoke.mockResolvedValue({data:{audio:MP3},error:null});
  await expect(api().askQuestionSpeech(' 질문이에요? ','ja-JP')).resolves.toBe(MP3);
  expect(mockInvoke).toHaveBeenCalledWith('speaking-coach',{body:{mode:'speak',text:'질문이에요?',language:'ja-JP'}});
 });
 test('an old server (400 unknown mode) means silent null, and it is not asked again',async()=>{
  const a=api();mockInvoke.mockResolvedValue(httpError(400,UNKNOWN_MODE_MESSAGE));
  await expect(a.askQuestionSpeech('하나')).resolves.toBeNull();
  await expect(a.askQuestionSpeech('둘')).resolves.toBeNull();
  expect(mockInvoke).toHaveBeenCalledTimes(1);
 });
 test('other failures are silent null and do not switch it off',async()=>{
  const a=api();
  mockInvoke.mockResolvedValueOnce(httpError(502,'질문 음성을 만들지 못했어요.')).mockResolvedValueOnce(httpError(401)).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({data:{audio:''},error:null}).mockResolvedValueOnce({data:{audio:MP3},error:null});
  for(let i=0;i<4;i++)await expect(a.askQuestionSpeech('질문')).resolves.toBeNull();
  await expect(a.askQuestionSpeech('질문')).resolves.toBe(MP3);
 });
 test('empty or too long text never reaches the server',async()=>{
  const a=api();
  await expect(a.askQuestionSpeech('  ')).resolves.toBeNull();
  await expect(a.askQuestionSpeech('x'.repeat(a.QUESTION_SPEECH_MAX+1))).resolves.toBeNull();
  expect(mockInvoke).not.toHaveBeenCalled();
 });
});

describe('cache',()=>{
 test('name: same language + exact text → same file; anything else → another file',()=>{
  const n=questionVoiceName('ko-KR','자기소개를 해 주세요.');
  expect(n).toBe(questionVoiceName('ko-KR','자기소개를 해 주세요.'));
  expect(n).toMatch(/^qv-ko-[0-9a-f]{32}\.mp3$/);
  expect(questionVoiceName('ja-JP','자기소개를 해 주세요.')).not.toBe(n);
  expect(questionVoiceName('ko-KR','자기소개를 해 주세요')).not.toBe(n);
  expect(questionVoiceName('ko-KR','자기소개를 해 주세요. ')).not.toBe(n);
 });
 test('prune keeps the newest files within the count and size caps, and always keeps the new one',()=>{
  const files=Array.from({length:5},(_,i)=>({name:'f'+i,size:10,at:i}));
  expect(pruneQuestionVoices(files,undefined,3,1000).sort()).toEqual(['f0','f1']);
  expect(pruneQuestionVoices(files,undefined,10,25).sort()).toEqual(['f0','f1','f2']);
  expect(pruneQuestionVoices(files,'f0',2,1000).sort()).toEqual(['f1','f2','f3']);
  expect(pruneQuestionVoices(files)).toEqual([]);
  expect(QV_MAX_FILES).toBe(200);expect(QV_MAX_BYTES).toBe(20*1024*1024);
 });
 test('the second time the same question plays from the phone, without the server',async()=>{
  const fetcher=jest.fn(async()=>MP3);
  const uri=await questionVoiceUri('질문','en-US',fetcher);
  expect(uri).toBe('file:///cache/question-voice/'+questionVoiceName('en-US','질문'));
  expect(mockFiles.get(uri!)).toBe(MP3);
  await expect(questionVoiceUri('질문','en-US',fetcher)).resolves.toBe(uri);
  expect(fetcher).toHaveBeenCalledTimes(1);
  await questionVoiceUri('질문','ko-KR',fetcher);expect(fetcher).toHaveBeenCalledTimes(2);
 });
 test('two asks at once share one server call; a failure saves nothing',async()=>{
  const fetcher=jest.fn(async()=>MP3);
  await Promise.all([questionVoiceUri('같은 질문','ko-KR',fetcher),questionVoiceUri('같은 질문','ko-KR',fetcher)]);
  expect(fetcher).toHaveBeenCalledTimes(1);
  mockFiles.clear();
  await expect(questionVoiceUri('없음','ko-KR',async()=>null)).resolves.toBeNull();
  await expect(questionVoiceUri('없음','ko-KR',async()=>{throw new Error('x')})).resolves.toBeNull();
  expect(mockFiles.size).toBe(0);
 });
});

describe('player',()=>{
 const fakeSound=()=>({playAsync:jest.fn(async()=>{}),unloadAsync:jest.fn(async()=>{})});
 test('plays, then the microphone taking the audio lane stops it at once',async()=>{
  const states:string[]=[],sound=fakeSound();
  const v=createQuestionVoice(Symbol('q'),s=>states.push(s),{resolve:async()=>'file:///a.mp3',load:async()=>sound});
  await v.play('질문','ko-KR');
  expect(sound.playAsync).toHaveBeenCalled();expect(states).toEqual(['loading','playing']);
  await claimStudyAudio(Symbol('speaking-capture'));
  expect(sound.unloadAsync).toHaveBeenCalled();expect(states[states.length-1]).toBe('idle');
  v.dispose();
 });
 test('stopped while the voice is still coming: nothing plays',async()=>{
  let give:(u:string)=>void=()=>{};const load=jest.fn(async()=>fakeSound());
  const v=createQuestionVoice(Symbol('q'),()=>{},{resolve:()=>new Promise<string>(r=>{give=r}),load});
  const p=v.play('질문','ko-KR');await flush();
  await claimStudyAudio(Symbol('speaking-capture'));
  give('file:///a.mp3');await p;
  expect(load).not.toHaveBeenCalled();
  v.dispose();
 });
 test('no voice (offline, old server) ends as failed without throwing',async()=>{
  const states:string[]=[];
  const v=createQuestionVoice(Symbol('q'),s=>states.push(s),{resolve:async()=>null,load:async()=>fakeSound()});
  await expect(v.play('질문','ko-KR')).resolves.toBeUndefined();
  expect(states).toEqual(['loading','failed']);
  v.dispose();
 });
 test('a new question replaces the old sound',async()=>{
  const a=fakeSound(),b=fakeSound(),sounds=[a,b];
  const v=createQuestionVoice(Symbol('q'),()=>{},{resolve:async t=>'file:///'+t,load:async()=>sounds.shift()!});
  await v.play('하나','ko-KR');await v.play('둘','ko-KR');
  expect(a.unloadAsync).toHaveBeenCalled();expect(b.playAsync).toHaveBeenCalled();expect(b.unloadAsync).not.toHaveBeenCalled();
  v.dispose();expect(b.unloadAsync).toHaveBeenCalled();
 });
});

describe('질문 읽어 주기 setting',()=>{
 test('on by default and for old archives; off is kept only as false',()=>{
  expect(readsQuestion(emptyArchive())).toBe(true);
  expect(readsQuestion(parseArchive(JSON.stringify({settings:{record:false}})).archive)).toBe(true);
  const off=parseArchive(JSON.stringify({settings:{record:true,readQuestion:false}})).archive;
  expect(readsQuestion(off)).toBe(false);expect(off.settings).toEqual({record:true,readQuestion:false});
  expect(parseArchive(JSON.stringify({settings:{readQuestion:'no'}})).archive.settings).toEqual({record:true});
 });
});
