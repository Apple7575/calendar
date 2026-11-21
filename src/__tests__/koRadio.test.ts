// 한국어 라디오(11/20): 순수 규칙 + 저장·만들기·정리(서버·파일은 가짜).
const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(k:string)=>mockStore.get(k)??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore.set(k,v)})}));
const mockFiles=new Map<string,string>();
const mockDeleted:string[]=[];
jest.mock('expo-file-system/legacy',()=>({
 documentDirectory:'file:///docs/',EncodingType:{Base64:'base64'},
 makeDirectoryAsync:jest.fn(async()=>{}),deleteAsync:jest.fn(async(p:string)=>{mockDeleted.push(p)}),
 writeAsStringAsync:jest.fn(async(p:string,v:string)=>{mockFiles.set(p,v)}),
}));
const mockInvoke=jest.fn();
jest.mock('../lib/supabase',()=>({supabase:{functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));
jest.mock('../../assets/radio/ko/koRadioEpisodes',()=>({KO_BUNDLED_EPISODES:[
 {id:'ko-habit-01',topic:'habit',n:1,title:'2분 규칙',summary:['작게 시작하기'],lines:[{speaker:'하루',text:'안녕하세요.',audio:101},{speaker:'소라',text:'반가워요.',audio:102}]},
]}));

import {addHistory,avoidListFor,base64Bytes,bumpNews,finishedAt,formatMB,koAudioPath,koBundledAudio,koBundledProgram,koCleanupTargets,koEpisodeProgram,koListenedTargets,
 newsLeft,normalizeKoScript,splitKoSentences,KO_COLLECTIONS,type KoEpisode} from '../lib/koRadio';
import {cleanupKoRadio,createKoNewsEpisode,createKoTopicEpisode,deleteKoEpisode,koRadioState,makeKoEpisode,resetKoRadio,setKoKeep} from '../lib/koRadioStore';
import {realLongResolver} from '../lib/longRadioPlayer';
import {radioCollections,collectionOf,episodeTag} from '../features/routine/radioPodcast';
import {todayKey} from '../lib/dateUtils';

const DAY=86400e3;
const ep=(o:Partial<KoEpisode>={}):KoEpisode=>({id:'e1',kind:'topic',topic:'habit',title:'제목',summary:['요약'],minutes:15,sources:[],createdAt:1,status:'ready',keep:false,
 lines:[{id:'a',speaker:'하루',text:'하나.',audio:'ko-radio/e1/a.mp3',bytes:1000},{id:'b',speaker:'소라',text:'둘.',audio:'ko-radio/e1/b.mp3',bytes:2000}],...o});
const ok=(result:unknown)=>({data:{result},error:null});
const fail=(status:number,body:unknown)=>({data:null,error:{context:{status,json:async()=>body}}});
const SCRIPT={title:'아침 30분',summary:['아침 시간 쓰기'],lines:[{speaker:'하루',text:'안녕하세요. 하루예요.'},{speaker:'소라',text:'소라예요! 반가워요?'},{speaker:'하루',text:'오늘은 아침 이야기예요.'}]};

beforeEach(()=>{mockStore.clear();mockFiles.clear();mockDeleted.length=0;mockInvoke.mockReset();resetKoRadio()});

describe('pure rules',()=>{
 test('Korean sentences split on . ? ! followed by a space, one line = one sentence',()=>{
  expect(splitKoSentences('안녕하세요. 오늘은 습관 이야기예요! 괜찮죠? 네')).toEqual(['안녕하세요.','오늘은 습관 이야기예요!','괜찮죠?','네']);
  expect(splitKoSentences('3.5%가 올랐어요.\n다음 줄.')).toEqual(['3.5%가 올랐어요.','다음 줄.']);
  const r=normalizeKoScript({...SCRIPT,sources:[{title:'기사',url:'https://a.example/1',press:'연합뉴스'},{title:'x',url:'javascript:1'}],minutes:5});
  expect(r.lines.map(l=>[l.speaker,l.text])).toEqual([['하루','안녕하세요.'],['하루','하루예요.'],['소라','소라예요!'],['소라','반가워요?'],['하루','오늘은 아침 이야기예요.']]);
  expect(r.sources).toEqual([{title:'기사',url:'https://a.example/1',press:'연합뉴스'}]);expect(r.minutes).toBe(5);
  expect(()=>normalizeKoScript({lines:[{speaker:'하루',text:'하나.'}]})).toThrow();
 });
 test('bundled episode → long radio program with stable sentence ids and audio keys; audio map for the resolver',()=>{
  const b={id:'ko-habit-01',topic:'habit' as const,n:1,title:'2분 규칙',summary:[],lines:[{speaker:'하루' as const,text:'안녕하세요.',audio:7}]};
  const p=koBundledProgram(b);
  expect(p).toMatchObject({id:'ko-habit-01',lang:'ko',collection:'ko-habit',unit:'문장',sentences:[{id:'ko-habit-01.s001',ja:'안녕하세요.',audio:'ko-habit-01/s001'}]});
  expect(koBundledAudio([b])).toEqual({'ko-habit-01/s001':7});
 });
 test('generated episode program: only voiced lines, collection by kind; collections and tags',()=>{
  const e=ep({lines:[...ep().lines,{id:'c',speaker:'하루',text:'아직.'}]});
  expect(koEpisodeProgram(e).sentences.map(s=>s.id)).toEqual(['a','b']);
  expect(koEpisodeProgram(ep({kind:'news',topic:undefined})).collection).toBe('ko-news');
  const progs=[koEpisodeProgram(e),koEpisodeProgram(ep({id:'n1',kind:'headline',topic:undefined}))];
  const cols=radioCollections(progs);
  for(const k of KO_COLLECTIONS)expect(cols.find(c=>c.id===k.id)?.ko).toBe(true); // empty Korean programs still show
  expect(cols.find(c=>c.id==='ko-habit')!.episodes.map(p=>p.id)).toEqual(['e1']);
  expect(cols.find(c=>c.id==='original')?.episodes.some(p=>p.lang==='ko')??false).toBe(false);
  expect(collectionOf(progs[1])).toBe('ko-news');expect(episodeTag(progs[0])).toBe('한국어 · 습관·집중·시간 관리');
 });
 test('avoid list: newest made/deleted episodes first, then bundled; only that topic',()=>{
  const eps=[ep({title:'새 회차',createdAt:50}),ep({id:'x',topic:'mind',title:'마음'})];
  const hist=addHistory([],ep({title:'지운 회차',summary:['예전 이야기']}),40);
  const bundled=[{id:'ko-habit-01',topic:'habit' as const,n:1,title:'2분 규칙',summary:['작게 시작'],lines:[]}];
  expect(avoidListFor('habit',bundled,eps,hist)).toEqual(['새 회차 — 요약','지운 회차 — 예전 이야기','2분 규칙 — 작게 시작']);
 });
 test('news: 10 a day, resets on a new day',()=>{
  let c=undefined as ReturnType<typeof bumpNews>|undefined;
  for(let i=0;i<10;i++)c=bumpNews(c,'2026-11-20');
  expect(newsLeft(c,'2026-11-20')).toBe(0);expect(newsLeft(c,'2026-11-21')).toBe(10);
 });
 test('cleanup: finished 7+ days ago and not kept; listened button ignores the 7 days',()=>{
  const now=100*DAY;
  const eps=[ep({id:'old'}),ep({id:'kept',keep:true}),ep({id:'recent'}),ep({id:'half'}),ep({id:'making',status:'making'})];
  const progress={old:{furthest:2,at:now-8*DAY},kept:{furthest:2,at:now-30*DAY},recent:{furthest:2,at:now-DAY},half:{furthest:1,at:now-30*DAY},making:{furthest:2,at:now-30*DAY}};
  expect(koCleanupTargets(eps,progress,now)).toEqual(['old']);
  expect(koListenedTargets(eps,progress)).toEqual(['old','recent']);
  expect(finishedAt(ep(),undefined)).toBeNull();
  expect(base64Bytes('QUJD')).toBe(3);expect(base64Bytes('QQ==')).toBe(1);expect(formatMB(1572864)).toBe('1.5MB');
 });
 test('resolver: device files under ko-radio/ and bundled keys both play',()=>{
  expect(realLongResolver({id:'a',ja:'x',audio:koAudioPath('ep 1','l1')})).toEqual({source:{uri:'file:///docs/ko-radio/ep_1/l1.mp3'}});
  expect(realLongResolver({id:'b',ja:'x',audio:'ko-habit-01/s002'})).toEqual({source:102});
 });
});

describe('store',()=>{
 test('new topic episode: avoid list sent, audio made in batches of 20 on the phone, sizes kept, then ready',async()=>{
  const lines=Array.from({length:25},(_,i)=>({speaker:i%2?'소라':'하루',text:`문장 ${i}.`}));
  mockInvoke.mockImplementation(async(_fn:string,{body}:any)=>{
   if(body.task==='ko_episode')return ok({title:'새 습관',summary:['요약'],lines,minutes:15});
   if(body.task==='radio_tts')return ok({audio:body.input.lines.map(()=>'QUJD')});
   throw new Error(body.task);
  });
  const made=await createKoTopicEpisode('habit',15);
  await makeKoEpisode(made.id); // the background job already running is returned
  const first=mockInvoke.mock.calls[0][1].body;
  expect(first).toEqual({task:'ko_episode',input:{topic:'habit',minutes:15,avoid:['2분 규칙 — 작게 시작하기']}});
  const tts=mockInvoke.mock.calls.filter(c=>c[1].body.task==='radio_tts').map(c=>c[1].body.input);
  expect(tts.map(t=>t.lines.length)).toEqual([20,5]);expect(tts[0].lang).toBe('ko');
  const saved=koRadioState().episodes[0];
  expect(saved.status).toBe('ready');expect(saved.lines.every(l=>l.audio?.startsWith(`ko-radio/${made.id}/`)&&l.bytes===3)).toBe(true);
  expect(mockFiles.size).toBe(25);
  expect(koRadioState().progress[made.id]).toBeUndefined();
 });
 test('a failed batch keeps what was made; making again only asks for the rest',async()=>{
  mockInvoke.mockImplementation(async(_f:string,{body}:any)=>body.task==='ko_episode'?ok({...SCRIPT,lines:Array.from({length:22},(_,i)=>({speaker:'하루',text:`문장 ${i}.`}))}):fail(502,{error:'ai_error'}));
  const made=await createKoTopicEpisode('dev',5);
  await makeKoEpisode(made.id).catch(()=>{});
  expect(koRadioState().episodes[0].status).toBe('failed');expect(koRadioState().progress[made.id]?.error).toBeTruthy();
  let n=0;
  mockInvoke.mockImplementation(async(_f:string,{body}:any)=>{n++;return n===1?ok({audio:body.input.lines.map(()=>'QQ==')}):fail(502,{error:'ai_error'})});
  await makeKoEpisode(made.id).catch(()=>{});
  expect(koRadioState().episodes[0].lines.filter(l=>l.audio)).toHaveLength(20);
  mockInvoke.mockImplementation(async(_f:string,{body}:any)=>ok({audio:body.input.lines.map(()=>'QQ==')}));
  await makeKoEpisode(made.id);
  expect(mockInvoke.mock.calls.at(-1)![1].body.input.lines).toHaveLength(2);
  expect(koRadioState().episodes[0].status).toBe('ready');
 });
 test('news: sends chosen categories, keeps sources hidden on the episode, counts 10 a day, server limit message shows',async()=>{
  mockInvoke.mockImplementation(async(_f:string,{body}:any)=>body.task==='ko_news'?ok({...SCRIPT,minutes:15,sources:[{title:'금리 동결',url:'https://www.yna.co.kr/view/1',press:'연합뉴스'}]}):ok({audio:body.input.lines.map(()=>'QQ==')}));
  const made=await createKoNewsEpisode('news');
  await makeKoEpisode(made.id);
  expect(mockInvoke.mock.calls[0][1].body).toEqual({task:'ko_news',input:{kind:'deep',categories:['it','economy','society','world','work']}});
  expect(koRadioState().episodes[0]).toMatchObject({kind:'news',sources:[{title:'금리 동결'}]});
  expect(koRadioState().news).toEqual({day:todayKey(),count:1});
  mockInvoke.mockResolvedValue(fail(429,{error:'daily_limit',message:'오늘 오늘 뉴스 만들기 10회를 모두 썼어요. 내일 다시 할 수 있어요.'}));
  await expect(createKoNewsEpisode('headline')).rejects.toThrow('10회를 모두 썼어요');
  expect(newsLeft(koRadioState().news,todayKey())).toBe(0);
  mockInvoke.mockClear();
  await expect(createKoNewsEpisode('headline')).rejects.toThrow('10번 모두');
  expect(mockInvoke).not.toHaveBeenCalled(); // blocked on the phone, no server call
 });
 test('old server: unknown task tells the server is not ready yet',async()=>{
  mockInvoke.mockResolvedValue(fail(400,{error:'unknown_task'}));
  await expect(createKoTopicEpisode('book',15)).rejects.toThrow('준비 중');
 });
 test('cleanup after 7 days deletes the folder, keeps kept ones, remembers titles so new episodes do not repeat',async()=>{
  const now=Date.now();
  resetKoRadio({episodes:[ep({id:'old'}),ep({id:'keep',title:'보관'})]});
  await setKoKeep('keep',true);
  const n=await cleanupKoRadio({old:{furthest:2,at:now-8*DAY},keep:{furthest:2,at:now-8*DAY}},now);
  expect(n).toBe(1);expect(koRadioState().episodes.map(e=>e.id)).toEqual(['keep']);
  expect(mockDeleted).toEqual(['file:///docs/ko-radio/old/']);
  expect(koRadioState().history[0]).toMatchObject({key:'habit',title:'제목'});
  await deleteKoEpisode('keep');expect(koRadioState().episodes).toEqual([]);
 });
 test('load: an episode that was being made when the app closed comes back as failed',async()=>{
  mockStore.set('koRadio.v1',JSON.stringify({episodes:[ep({status:'making'})],history:[],categories:['it']}));
  jest.resetModules();
  const fresh=require('../lib/koRadioStore');
  await fresh.loadKoRadio();
  expect(fresh.koRadioState().episodes[0].status).toBe('failed');expect(fresh.koRadioState().categories).toEqual(['it']);
 });
});
