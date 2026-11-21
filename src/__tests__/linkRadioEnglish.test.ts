// 대표님 11/20 #2E43M: 유튜브 링크 라디오를 일본어 말고 한국어·영어로도. 여기는 영어 회차(기기 쪽 규칙 + 서버 함수를 시험대로).
const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(k:string)=>mockStore.get(k)??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore.set(k,v)})}));
const mockFiles=new Map<string,string>();
jest.mock('expo-file-system/legacy',()=>({
 documentDirectory:'file:///docs/',EncodingType:{Base64:'base64'},
 makeDirectoryAsync:jest.fn(async()=>{}),deleteAsync:jest.fn(async()=>{}),
 writeAsStringAsync:jest.fn(async(p:string,v:string)=>{mockFiles.set(p,v)}),
}));
const mockInvoke=jest.fn();
jest.mock('../lib/aiHelper',()=>({invokeHelper:(...a:unknown[])=>mockInvoke(...a)}));
jest.mock('../lib/youtubeTranscript',()=>({youtubeVideoId:()=>'vid',fetchYouTubeTranscript:async()=>({ok:false,reason:'network'})}));

import {cleanLines,linkEpisodeProgram,linkLang,normalizeLinkScript,splitEnglishSentences,splitLineAt,LINK_CREATE_LANGS,type LinkEpisode} from '../lib/linkRadio';
import {draftLinkEpisode,linkRadioState,loadLinkRadio,makeLinkEpisode,resetLinkRadio,setLinkCreateLang} from '../lib/linkRadioStore';
import {collectionOf,episodeTag,radioCollections} from '../features/routine/radioPodcast';
import {EN_SCRIPT_SCHEMA,EN_TTS_INSTRUCTIONS,enLinkPrompt,enLinkScript} from '../../supabase/functions/_shared/enLinkRadio';

beforeEach(()=>{mockStore.clear();mockFiles.clear();mockInvoke.mockReset();resetLinkRadio()});

describe('device rules',()=>{
 test('three choices in one row: 일본어 · 한국어 · 영어',()=>{
  expect(LINK_CREATE_LANGS.map(l=>[l.id,l.label])).toEqual([['ja','일본어'],['ko','한국어'],['en','영어']]);
 });
 test('the last chosen language is remembered across launches; unknown saved values fall back to Japanese',async()=>{
  expect(linkRadioState().createLang).toBe('ja');
  await setLinkCreateLang('en');
  expect(linkRadioState().createLang).toBe('en');
  expect(JSON.parse(mockStore.get('linkRadio.v1')!).createLang).toBe('en');
  // a store saved before this change has no createLang
  mockStore.set('linkRadio.v1',JSON.stringify({episodes:[],programs:[]}));
  jest.resetModules();
  const fresh=require('../lib/linkRadioStore');await fresh.loadLinkRadio();
  expect(fresh.linkRadioState().createLang).toBe('ja');
  void loadLinkRadio;
 });
 test('English sentences split at . ! ? before a capital; abbreviations and decimals stay together',()=>{
  expect(splitEnglishSentences('Hello there. Today we talk about habits! Ready? I am.')).toEqual(['Hello there.','Today we talk about habits!','Ready?','I am.']);
  expect(splitEnglishSentences('Dr. Kim moved to the U.S. in 2010. It took 2.5 years.')).toEqual(['Dr. Kim moved to the U.S. in 2010.','It took 2.5 years.']);
  expect(splitEnglishSentences('She said, "Really?" Then she laughed.')).toEqual(['She said, "Really?"','Then she laughed.']);
  expect(splitEnglishSentences('no end mark')).toEqual(['no end mark']);
 });
 test('English script keeps the AI lines with their Korean; words match without caring about capitals',()=>{
  const r=normalizeLinkScript({titleKo:'습관',titleJa:'Small Habits',summary:['a'],lines:[
   {speaker:'하루',ja:'Hello, and welcome back.',ko:'안녕하세요, 다시 오신 걸 환영해요.'},
   {speaker:'소라',ja:'Consistency matters more than intensity.',ko:'강도보다 꾸준함이 더 중요해요.'},
   {speaker:'하루',ja:'  ',ko:''},
  ],words:[{word:'consistency',reading:'',meaning:'꾸준함'},{word:'absent',reading:'',meaning:'없음'}]},'en');
  expect(r.lines.map(l=>[l.speaker,l.ja,l.ko])).toEqual([['하루','Hello, and welcome back.','안녕하세요, 다시 오신 걸 환영해요.'],['소라','Consistency matters more than intensity.','강도보다 꾸준함이 더 중요해요.']]);
  expect(r.words.map(w=>w.word)).toEqual(['consistency']);expect(r.words[0].firstSentence).toBe(r.lines[1].id);
  expect(r.titleJa).toBe('Small Habits');
 });
 test('editing an English block into two sentences splits it; Japanese rules are not applied to English',()=>{
  const lines=[{id:'a',speaker:'하루' as const,ja:'First one. Second one.',ko:'k',audio:'link-radio/x/a.mp3'}];
  const out=splitLineAt(lines,0,'en');
  expect(out.map(l=>l.ja)).toEqual(['First one.','Second one.']);expect(out[0].id).toBe('a');expect(out[0].audio).toBeUndefined();expect(out[1].ko).toBe('');
  // with the Japanese rule (default) the same text stays one block: '.' is not a Japanese sentence end
  expect(splitLineAt(lines,0)).toHaveLength(1);
  expect(cleanLines([{id:'b',speaker:'소라',ja:' ',ko:''},...lines],'en').map(l=>l.ja)).toEqual(['First one.','Second one.']);
 });
 test('draft → make in English: lang goes to all three server tasks, the episode remembers its language and plays as an English program',async()=>{
  const lines=Array.from({length:12},(_,i)=>({speaker:i%2?'소라':'하루',ja:`This is sentence number ${i}.`,ko:i===3?'':`해석${i}`}));
  mockInvoke.mockImplementation(async(task:string,input:any)=>{
   if(task==='radio_script')return {lang:'en',titleKo:'제목',titleJa:'Title',summary:['요약'],lines,words:[{word:'sentence',reading:'',meaning:'문장'}]};
   if(task==='radio_ko')return {ko:input.lines.map((l:string)=>`한:${l}`)};
   if(task==='radio_tts')return {audio:input.lines.map((l:any)=>`b64:${l.text}`)};
   throw new Error(task);
  });
  const ep=await draftLinkEpisode({url:'https://youtu.be/x',sourceTitle:'영상',sourceText:'word '.repeat(20),minutes:6,program:'mine',lang:'en'});
  expect(mockInvoke).toHaveBeenCalledWith('radio_script',expect.objectContaining({lang:'en',minutes:6}));
  expect(ep.lang).toBe('en');expect(ep.lines).toHaveLength(12);
  await makeLinkEpisode(ep.id);
  const done=linkRadioState().episodes.find(e=>e.id===ep.id) as LinkEpisode;
  expect(done.status).toBe('ready');expect(done.lang).toBe('en');
  expect(mockInvoke).toHaveBeenCalledWith('radio_ko',{lines:['This is sentence number 3.'],lang:'en'});
  const tts=mockInvoke.mock.calls.filter(c=>c[0]==='radio_tts');
  expect(tts.map(c=>[c[1].lang,c[1].lines.length])).toEqual([['en',10],['en',2]]);
  expect(JSON.parse(mockStore.get('linkRadio.v1')!).episodes[0].lang).toBe('en');
  // same screens as the bundled English radio: lang 'en' keeps it off furigana, the Japanese word AI and Japanese speech recognition
  const program=linkEpisodeProgram(done);
  expect(program.lang).toBe('en');expect(program.link).toBe(true);
  expect(program.sentences[3]).toMatchObject({ja:'This is sentence number 3.',ko:'한:This is sentence number 3.'});
  expect(program.sentences.some(s=>s.reading)).toBe(false);
  expect(episodeTag(program)).toBe('영어 · 링크');expect(collectionOf(program)).toBe('mine');
  // it sits in 내 링크 라디오, not in the bundled English levels
  const cols=radioCollections([program]);
  expect(cols.find(c=>c.id==='mine')!.episodes.map(e=>e.id)).toEqual([ep.id]);
  expect(cols.filter(c=>c.id.startsWith('en-')).every(c=>c.episodes.length===0)).toBe(true);
 });
 test('Japanese stays exactly as before: no lang on the calls or the episode; an episode saved without a language is Japanese',async()=>{
  mockInvoke.mockImplementation(async(task:string,input:any)=>task==='radio_script'?{titleKo:'t',titleJa:'題',summary:[],lines:[{speaker:'하루',ja:'文です。',ko:''}],words:[]}
   :task==='radio_ko'?{ko:['문장이에요.']}:{audio:input.lines.map(()=>'b64')});
  const ep=await draftLinkEpisode({url:'',sourceTitle:'t',sourceText:'あ'.repeat(40),minutes:3,program:'mine'});
  expect('lang' in mockInvoke.mock.calls[0][1]).toBe(false);expect('lang' in ep).toBe(false);
  await makeLinkEpisode(ep.id);
  expect(mockInvoke).toHaveBeenCalledWith('radio_ko',{lines:['文です。']});
  expect(mockInvoke.mock.calls.find(c=>c[0]==='radio_tts')![1]).toEqual({lines:[{text:'文です。',speaker:'하루'}]});
  const done=linkRadioState().episodes[0];
  expect(linkLang(done)).toBe('ja');expect(linkEpisodeProgram(done).lang).toBeUndefined();expect(episodeTag(linkEpisodeProgram(done))).toBe('N2 · 링크');
 });
 test('a server that does not know English yet (answers with a Japanese script) is not saved as an English episode',async()=>{
  mockInvoke.mockResolvedValue({titleKo:'t',titleJa:'題',summary:[],lines:[{speaker:'하루',ja:'文です。',ko:'k'}],words:[]});
  await expect(draftLinkEpisode({url:'',sourceTitle:'t',sourceText:'word '.repeat(20),minutes:3,program:'mine',lang:'en'})).rejects.toThrow('영어 라디오는 아직 준비 중이에요');
  expect(linkRadioState().episodes).toHaveLength(0);
 });
});

describe('server rules (_shared/enLinkRadio.ts)',()=>{
 test('strict schema: closed objects, every key required, enum strings without double quotes',()=>{
  const walk=(node:any)=>{if(!node||typeof node!=='object')return;if(node.type==='object'){expect(node.additionalProperties).toBe(false);expect(new Set(node.required)).toEqual(new Set(Object.keys(node.properties)))}
   if(node.enum)for(const v of node.enum)expect(String(v)).not.toContain('"');for(const v of Object.values(node))walk(v)};
  walk(EN_SCRIPT_SCHEMA.schema);
  expect(EN_SCRIPT_SCHEMA.schema.properties.lines.items.properties.speaker.enum).toEqual(['하루','소라']);
 });
 test('prompt: B2~C1 English, two hosts, one sentence per line, nothing invented; reading note says once and text only',()=>{
  const p=enLinkPrompt('영상',  '원문 내용',6);
  expect(p.system).toMatch(/B2~C1/);expect(p.system).toMatch(/하루\(Haru\)/);expect(p.system).toMatch(/소라\(Sora\)/);expect(p.system).toMatch(/약 54문장/);expect(p.system).toMatch(/지어내지 마/);
  expect(p.user).toBe('제목: 영상\n\n원문:\n원문 내용');
  expect(EN_TTS_INSTRUCTIONS).toMatch(/English radio host/);expect(EN_TTS_INSTRUCTIONS).toMatch(/exactly once/);
 });
 test('the answer is reshaped to what the app already reads (ja = original sentence), empty lines dropped, no lines → null',()=>{
  const r=enLinkScript({titleKo:'습관',titleEn:'Small Habits',summary:['a'],lines:[{speaker:'소라',en:' Hi there. ',ko:'안녕.'},{speaker:'누구',en:'',ko:''}],words:[{word:'habit',meaning:'습관'},{word:'',meaning:'x'}]}) as any;
  expect(r).toMatchObject({lang:'en',titleKo:'습관',titleJa:'Small Habits',lines:[{speaker:'소라',ja:'Hi there.',ko:'안녕.'}],words:[{word:'habit',reading:'',meaning:'습관'}]});
  expect(enLinkScript({lines:[]})).toBeNull();expect(enLinkScript(null)).toBeNull();
 });
});

describe('ai-helper (edge harness)',()=>{
 const edge=require('../../scripts/ai-bench/edge.cjs');
 const env=()=>({OPENAI_API_KEY:'test-only',SUPABASE_URL:'https://test.invalid',SUPABASE_SERVICE_ROLE_KEY:'x'});
 const openai=(content:object)=>new Response(JSON.stringify({choices:[{message:{content:JSON.stringify(content)}}],usage:{prompt_tokens:1,completion_tokens:1}}),{status:200});
 function run(body:object,content:object={}){
  const calls:{url:string;body?:any}[]=[];
  const handler=edge.loadFunction('ai-helper',{env,call:async(url:string,options:any)=>{
   calls.push({url,body:options?.body&&String(options.body).startsWith('{')?JSON.parse(options.body):undefined});
   if(url.includes('api.openai.com/v1/audio/speech'))return new Response(new Uint8Array([65,66,67]),{status:200});
   return openai(content);
  }});
  return {calls,res:handler(edge.post(body)) as Promise<Response>};
 }
 const SOURCE='This video explains how small habits add up over time. '.repeat(2);
 test('radio_script lang en: English prompt and schema, answer comes back in the shape the app reads',async()=>{
  const {calls,res}=run({task:'radio_script',input:{lang:'en',title:'Habits',sourceText:SOURCE,minutes:3}},
   {titleKo:'작은 습관',titleEn:'Small Habits',summary:['요약'],lines:[{speaker:'하루',en:'Hello, and welcome back.',ko:'안녕하세요.'},{speaker:'소라',en:'Thanks for having me.',ko:'불러 주셔서 고마워요.'}],words:[{word:'welcome',meaning:'환영하다'}]});
  const r=await res;expect(r.status).toBe(200);
  const out=(await r.json()).result;
  expect(out).toMatchObject({lang:'en',titleKo:'작은 습관',titleJa:'Small Habits',lines:[{speaker:'하루',ja:'Hello, and welcome back.',ko:'안녕하세요.'},{speaker:'소라',ja:'Thanks for having me.',ko:'불러 주셔서 고마워요.'}]});
  expect(calls[0].body).toMatchObject({store:false,response_format:{type:'json_schema',json_schema:{name:'radio_script_en',strict:true}}});
  expect(calls[0].body.messages[0].content).toMatch(/B2~C1/);expect(calls[0].body.messages[0].content).toMatch(/약 27문장/);
  expect(calls[0].body.messages[1].content).toMatch(/^제목: Habits/);
  // an empty script is an error, not an empty episode
  expect((await run({task:'radio_script',input:{lang:'en',title:'x',sourceText:SOURCE}},{titleKo:'',titleEn:'',summary:[],lines:[],words:[]}).res).status).toBe(502);
  expect((await run({task:'radio_script',input:{lang:'en',title:'x',sourceText:'short'}}).res).status).toBe(400);
 });
 test('radio_script without lang (older app) is still the Japanese N2 script, passed through untouched',async()=>{
  const ja={titleKo:'습관',titleJa:'習慣',summary:[],lines:[{speaker:'하루',ja:'こんにちは。',ko:'안녕하세요.'}],words:[]};
  const {calls,res}=run({task:'radio_script',input:{title:'영상',sourceText:SOURCE,minutes:6}},ja);
  expect((await (await res).json()).result).toEqual(ja);
  expect(calls[0].body.response_format.json_schema.name).toBe('radio_script');
  expect(calls[0].body.messages[0].content).toMatch(/JLPT N2/);expect(calls[0].body.messages[0].content).toMatch(/약 48문장/);
 });
 test('radio_ko: English lines get the English-to-Korean instruction, Japanese stays',async()=>{
  const en=run({task:'radio_ko',input:{lang:'en',lines:['Hello there.']}},{ko:['안녕하세요.']});
  expect((await (await en.res).json()).result.ko).toEqual(['안녕하세요.']);expect(en.calls[0].body.messages[0].content).toMatch(/^영어 라디오 대본/);
  const ja=run({task:'radio_ko',input:{lines:['こんにちは。']}},{ko:['안녕하세요.']});
  await ja.res;expect(ja.calls[0].body.messages[0].content).toMatch(/^일본어 라디오 대본/);
 });
 test('radio_tts lang en: English reading note, same voices, 10 per call, speed is 1 (0.95 crackles)',async()=>{
  const long='word '.repeat(50).trim(); // 249 characters: must not be cut at the Japanese 200 limit
  const en=run({task:'radio_tts',input:{lang:'en',lines:[{text:long,speaker:'하루'},...Array.from({length:11},(_,i)=>({text:`Line ${i}.`,speaker:i%2?'하루':'소라'}))]}});
  const r=await en.res;expect(r.status).toBe(200);expect((await r.json()).result.audio).toHaveLength(10);
  expect(en.calls[0].body).toMatchObject({model:'gpt-4o-mini-tts',voice:'cedar',input:long,speed:1});expect(en.calls[1].body.voice).toBe('marin');
  expect(en.calls.every(c=>c.body.speed===1)).toBe(true);
  expect(en.calls[0].body.instructions).toMatch(/English radio host/);expect(en.calls[0].body.instructions).not.toMatch(/日本語|한국어/);
  const ja=run({task:'radio_tts',input:{lines:[{text:'文。',speaker:'하루'}]}});
  await ja.res;expect(ja.calls[0].body.instructions).toMatch(/日本語/);expect(ja.calls[0].body.speed).toBe(1);
 });
});
