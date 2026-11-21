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
const mockTranscript=jest.fn();
jest.mock('../lib/youtubeTranscript',()=>({youtubeVideoId:(u:string)=>u.includes('youtu')?'vid':null,fetchYouTubeTranscript:(...a:unknown[])=>mockTranscript(...a)}));

import {cleanLines,linkEpisodeProgram,normalizeLinkScript,splitJapaneseSentences,splitLineAt,type LinkEpisode} from '../lib/linkRadio';
import {draftLinkEpisode,fetchLinkSource,linkRadioState,makeLinkEpisode,resetLinkRadio} from '../lib/linkRadioStore';
import {realLongResolver} from '../lib/longRadioPlayer';
import {radioCollections} from '../features/routine/radioPodcast';

beforeEach(()=>{mockStore.clear();mockFiles.clear();mockInvoke.mockReset();mockTranscript.mockReset();resetLinkRadio()});

test('대표님 11/13: one block = one sentence. こんにちは。 and the next sentence are split, closing quotes stay on their sentence',()=>{
 expect(splitJapaneseSentences('こんにちは。今日は、動画を振り返ってみましょう。')).toEqual(['こんにちは。','今日は、動画を振り返ってみましょう。']);
 expect(splitJapaneseSentences('「本当？」と聞きました。はい！')).toEqual(['「本当？」と聞きました。','はい！']);
 expect(splitJapaneseSentences('句点がない文')).toEqual(['句点がない文']);
});

test('AI script is normalized: merged sentences become separate lines, words must appear in the script',()=>{
 const r=normalizeLinkScript({titleKo:'습관',titleJa:'習慣',summary:['a','b','c','d'],lines:[
  {speaker:'하루',ja:'こんにちは。今日は習慣の話です。',ko:'안녕하세요. 오늘은 습관 이야기예요.'},
  {speaker:'소라',ja:'はい。',ko:'네.'},
  {speaker:'x',ja:'   ',ko:''},
 ],words:[{word:'習慣',reading:'しゅうかん',meaning:'습관'},{word:'存在しない',reading:'',meaning:'없음'}]});
 expect(r.lines.map(l=>[l.speaker,l.ja])).toEqual([['하루','こんにちは。'],['하루','今日は習慣の話です。'],['소라','はい。']]);
 // a merged line's Korean no longer matches either half, so it is left for the AI to fill per sentence
 expect(r.lines[0].ko).toBe('');expect(r.lines[2].ko).toBe('네.');
 expect(r.words.map(w=>w.word)).toEqual(['習慣']);expect(r.words[0].firstSentence).toBe(r.lines[1].id);
 expect(r.summary).toHaveLength(3);
 expect(()=>normalizeLinkScript({lines:[]})).toThrow();
});

test('editing a block into two sentences splits it on blur, keeping the first id and clearing audio',()=>{
 const lines=[{id:'a',speaker:'하루' as const,ja:'一つ目。二つ目。',ko:'k',audio:'file:///x.mp3'}];
 const out=splitLineAt(lines,0);
 expect(out.map(l=>l.ja)).toEqual(['一つ目。','二つ目。']);expect(out[0].id).toBe('a');expect(out[0].audio).toBeUndefined();expect(out[1].ko).toBe('');
 expect(cleanLines([{id:'b',speaker:'소라',ja:'  ',ko:''},...lines]).map(l=>l.ja)).toEqual(['一つ目。','二つ目。']);
});

test('fetchLinkSource: non-YouTube and missing captions fall back to pasting',async()=>{
 expect(await fetchLinkSource('https://example.com')).toEqual({ok:false,reason:'not_youtube'});
 mockTranscript.mockResolvedValue({ok:false,reason:'no_captions',title:'영상'});
 expect(await fetchLinkSource('https://youtu.be/x')).toEqual({ok:false,reason:'no_captions',title:'영상'});
 mockTranscript.mockResolvedValue({ok:true,videoId:'vid',title:'영상',text:'本文',lang:'ja'});
 expect(await fetchLinkSource('https://youtu.be/x')).toMatchObject({ok:true,title:'영상',text:'本文'});
});

test('draft → make: Korean filled for missing lines, audio made in batches of 10 and saved per sentence, then ready and playable',async()=>{
 const lines=Array.from({length:12},(_,i)=>({speaker:i%2?'소라':'하루',ja:`文${i}です。`,ko:i===3?'':`해석${i}`}));
 mockInvoke.mockImplementation(async(task:string,input:any)=>{
  if(task==='radio_script')return {titleKo:'제목',titleJa:'題',summary:['요약'],lines,words:[]};
  if(task==='radio_ko')return {ko:input.lines.map((l:string)=>`한:${l}`)};
  if(task==='radio_tts')return {audio:input.lines.map((l:any)=>`b64:${l.text}`)};
  throw new Error(task);
 });
 const ep=await draftLinkEpisode({url:'https://youtu.be/x',sourceTitle:'영상',sourceText:'あ'.repeat(40),minutes:6,program:'mine',cover:'n2-07'});
 expect(mockInvoke).toHaveBeenCalledWith('radio_script',expect.objectContaining({minutes:6,title:'영상'}));
 expect(ep.status).toBe('draft');expect(ep.cover).toBe('n2-07');
 await makeLinkEpisode(ep.id);
 const done=linkRadioState().episodes.find(e=>e.id===ep.id) as LinkEpisode;
 expect(done.status).toBe('ready');
 expect(mockInvoke).toHaveBeenCalledWith('radio_ko',{lines:['文3です。']});
 const tts=mockInvoke.mock.calls.filter(c=>c[0]==='radio_tts');
 expect(tts.map(c=>c[1].lines.length)).toEqual([10,2]);
 expect(tts[0][1].lines[1]).toEqual({text:'文1です。',speaker:'소라'});
 // Task R: only the name under the documents folder is saved, so an app update (new container path) still finds it
 expect(done.lines.every(l=>l.audio?.startsWith(`link-radio/${ep.id.replace(/[^\w-]/g,'_')}/`))).toBe(true);
 expect(mockFiles.get(`file:///docs/${done.lines[0].audio}`)).toBe('b64:文0です。');
 expect(done.lines[3].ko).toBe('한:文3です。');
 expect(linkRadioState().progress[ep.id]).toBeUndefined();
 // the long radio player reads the device file
 const program=linkEpisodeProgram(done);
 expect(program.sentences).toHaveLength(12);
 expect(realLongResolver(program.sentences[0])).toEqual({source:{uri:`file:///docs/${done.lines[0].audio}`}});
 // saved for next launch
 expect(JSON.parse(mockStore.get('linkRadio.v1')!).episodes[0].status).toBe('ready');
});

test('a failed audio batch keeps what was made, returns to draft with an error, and a retry only makes the rest',async()=>{
 let fail=true;
 mockInvoke.mockImplementation(async(task:string,input:any)=>{
  if(task==='radio_script')return {titleKo:'t',titleJa:'',summary:[],lines:Array.from({length:12},(_,i)=>({speaker:'하루',ja:`文${i}。`,ko:'k'})),words:[]};
  if(task==='radio_tts'){if(input.lines[0].text==='文10。'&&fail)throw new Error('AI 요청에 실패했어요.');return {audio:input.lines.map(()=>'b64')}}
  return {};
 });
 const ep=await draftLinkEpisode({url:'',sourceTitle:'붙여 넣은 내용',sourceText:'あ'.repeat(40),minutes:3,program:'n2'});
 await expect(makeLinkEpisode(ep.id)).rejects.toThrow();
 let now=linkRadioState().episodes[0];
 expect(now.status).toBe('draft');expect(now.lines.filter(l=>l.audio)).toHaveLength(10);
 expect(linkRadioState().progress[ep.id]?.error).toBe('AI 요청에 실패했어요.');
 fail=false;mockInvoke.mockClear();
 await makeLinkEpisode(ep.id);
 now=linkRadioState().episodes[0];
 expect(now.status).toBe('ready');
 expect(mockInvoke.mock.calls.filter(c=>c[0]==='radio_tts').map(c=>c[1].lines.length)).toEqual([2]);
});

test('collections: link episodes join the chosen program; 내 링크 라디오 shows even when empty',()=>{
 const base=[{id:'n2-01',title:'a',sentences:[]},{id:'ep01',title:'b',sentences:[]}];
 const linkN2={id:'link-1',title:'c',sentences:[],link:true,collection:'n2',cover:'n2-03'};
 const linkCustom={id:'link-2',title:'d',sentences:[],link:true,collection:'p-1'};
 const cols=radioCollections([...base,linkN2,linkCustom],[{id:'p-1',title:'경제 뉴스',cover:'n2-05'}]);
 expect(cols.filter(c=>!c.ko).map(c=>[c.id,c.episodes.map(e=>e.id)])).toEqual([['n2',['n2-01','link-1']],['original',['ep01']],['mine',[]],['p-1',['link-2']]]);
 expect(cols.find(c=>c.id==='p-1')?.cover).toBe('n2-05');
});

test('Task R: an old absolute audio path is read back as the file name in this episode folder, rebuilt with the current documents folder',async()=>{
 const {migrateLinkEpisode,linkAudioUri}=require('../lib/linkRadio');
 const old={id:'link-1',program:'mine',title:'t',titleJa:'',cover:'c',sourceUrl:'',sourceTitle:'',minutes:6,summary:[],words:[],createdAt:1,status:'ready',
  lines:[{id:'l1',speaker:'하루',ja:'あ。',ko:'',audio:'file:///var/mobile/Containers/Data/Application/OLD-UUID/Documents/link-radio/link-1/l1.mp3'},{id:'l2',speaker:'소라',ja:'い。',ko:''},{id:'l3',speaker:'소라',ja:'う。',ko:'',audio:'link-radio/link-1/l3.mp3'}]};
 const moved=migrateLinkEpisode(old);
 expect(moved.lines.map((l:any)=>l.audio)).toEqual(['link-radio/link-1/l1.mp3',undefined,'link-radio/link-1/l3.mp3']);
 expect(migrateLinkEpisode(moved)).toBe(moved);
 expect(linkAudioUri('link-radio/link-1/l1.mp3','file:///NEW/Documents/')).toBe('file:///NEW/Documents/link-radio/link-1/l1.mp3');
 expect(linkAudioUri('link-radio/x.mp3',null)).toBeNull();
 expect(realLongResolver({id:'l1',ja:'あ。',audio:'link-radio/link-1/l1.mp3'})).toEqual({source:{uri:'file:///docs/link-radio/link-1/l1.mp3'}});
 // the store migrates on load (files are not moved)
 mockStore.set('linkRadio.v1',JSON.stringify({episodes:[old],programs:[]}));
 await new Promise<void>((done,fail)=>jest.isolateModules(()=>{
  const store=require('../lib/linkRadioStore');
  store.loadLinkRadio().then(()=>{try{expect(store.linkRadioState().episodes[0].lines[0].audio).toBe('link-radio/link-1/l1.mp3');done()}catch(e){fail(e)}},fail);
 }));
});
