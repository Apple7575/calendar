const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(k:string)=>mockStore.get(k)??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore.set(k,v)})}));
jest.mock('../lib/aiHelper',()=>({invokeHelper:jest.fn()}));
jest.mock('../lib/youtubeTranscript',()=>({...jest.requireActual('../lib/youtubeTranscript'),fetchYouTubeTranscript:jest.fn()}));

import {invokeHelper} from '../lib/aiHelper';
import {fetchYouTubeTranscript} from '../lib/youtubeTranscript';
import {LEARN_LINKS_KEY,applyAnalysis,createLink,detectSource,dueCards,linkStatus,markReviewed,normalizeUrl,parseLearnLinks,type LearnLink} from '../lib/learnLinks';
import {LEARN_SOURCE_LIMIT,analyzeLearnLink,clipSource,normalizeAnalysis} from '../lib/learnLinkAI';
import {learnLinks,resetLearnLinksForTest} from '../lib/learnLinksStore';
import {NOTE,analyzeFor,learnFlowState,pasteAndAnalyze,processLearnLink,resetLearnFlowForTest,saveLearnLink} from '../lib/learnLinkFlow';

const invoke=invokeHelper as jest.Mock,fetchTranscript=fetchYouTubeTranscript as jest.Mock;
const SAVED=new Date(2026,10,10,21,0);
const analysis={actions:[{text:'자기 전 휴대폰 거실에 두기',kind:'routine' as const,slot:'evening' as const},{text:'한 달 동안 매일 10분 읽기',kind:'goal' as const,slot:'evening' as const}],cards:[{q:'왜 환경을 바꾸나?',a:'의지보다 환경이 행동을 정한다'},{q:'작게 시작하는 기준은?',a:'2분 안에 끝나는 크기'}]};
const flush=()=>new Promise(r=>setTimeout(r,0));

beforeEach(()=>{mockStore.clear();resetLearnLinksForTest();resetLearnFlowForTest();invoke.mockReset();fetchTranscript.mockReset();});

describe('model',()=>{
 test('normalizes urls and detects the source',()=>{
  expect(normalizeUrl('  youtu.be/dQw4w9WgXcQ ')).toBe('https://youtu.be/dQw4w9WgXcQ');
  expect(normalizeUrl('이거 봐 https://www.instagram.com/reel/abc/ 좋아')).toBe('https://www.instagram.com/reel/abc/');
  expect(normalizeUrl('그냥 글')).toBeNull();
  expect(normalizeUrl('localhost')).toBeNull();
  expect(detectSource('https://youtu.be/dQw4w9WgXcQ')).toBe('youtube');
  expect(detectSource('https://www.instagram.com/p/x/')).toBe('instagram');
  expect(detectSource('https://brunch.co.kr/@a/1')).toBe('web');
  expect(createLink('https://brunch.co.kr/@a/1',SAVED)).toMatchObject({title:'brunch.co.kr',source:'web',memo:'',actions:[],cards:[]});
 });

 test('status follows text and analysis',()=>{
  const link=createLink('https://www.instagram.com/p/x/',SAVED);
  expect(linkStatus(link)).toBe('needsText');
  expect(linkStatus({...link,sourceText:'글'})).toBe('toAnalyze');
  expect(linkStatus(applyAnalysis({...link,sourceText:'글'},analysis,SAVED))).toBe('ready');
 });

 test('cards come back 1, 3 and 7 days after saving; a missed stage folds into the latest one',()=>{
  const link=applyAnalysis(createLink('https://x.com/a',SAVED),analysis,SAVED);
  const links=[link];
  expect(dueCards(links,'2026-11-10')).toHaveLength(0);
  const day1=dueCards(links,'2026-11-11');
  expect(day1.map(d=>d.stage)).toEqual([1,1]);
  const after1=markReviewed(links,link.id,link.cards[0].id,'2026-11-11');
  expect(dueCards(after1,'2026-11-11').map(d=>d.card.id)).toEqual([link.cards[1].id]);
  expect(dueCards(after1,'2026-11-12').map(d=>d.card.id)).toEqual([link.cards[1].id]);
  expect(dueCards(after1,'2026-11-13').map(d=>d.stage)).toEqual([3,3]);
  // 두 번째 카드는 1일차를 놓쳤다: 7일차에 한 번만 나오고, 보면 1·3·7이 모두 끝난다.
  const skipped=markReviewed(after1,link.id,link.cards[1].id,'2026-11-17');
  expect(skipped[0].cards[1].done).toEqual([1,3,7]);
  expect(dueCards(skipped,'2026-11-30').map(d=>d.card.id)).toEqual([link.cards[0].id]);
 });

 test('stored text that is broken is ignored item by item',()=>{
  const good=createLink('https://x.com/a',SAVED);
  expect(parseLearnLinks(JSON.stringify([good,{id:1},null]))).toEqual([good]);
  expect(parseLearnLinks('{bad')).toEqual([]);
  expect(parseLearnLinks(null)).toEqual([]);
 });
});

describe('ai',()=>{
 test('long text keeps the start and the end within the limit',()=>{
  const long='가'.repeat(15000)+'나'.repeat(10000)+'끝';
  const clipped=clipSource(long);
  expect(clipped.length).toBeLessThanOrEqual(LEARN_SOURCE_LIMIT);
  expect(clipped.startsWith('가')).toBe(true);
  expect(clipped.endsWith('끝')).toBe(true);
  expect(clipSource('  짧은 글  ')).toBe('짧은 글');
 });

 test('sends title and clipped text to learn_link and cleans the answer',async()=>{
  invoke.mockResolvedValue({actions:[...analysis.actions,{text:'넷째',kind:'x',slot:'y'},{text:''}],cards:[...analysis.cards,{q:'답 없음'}]});
  const result=await analyzeLearnLink(' 제목 ','본문 '.repeat(10000));
  expect(invoke).toHaveBeenCalledWith('learn_link',{title:'제목',sourceText:expect.any(String)});
  expect((invoke.mock.calls[0][1].sourceText as string).length).toBeLessThanOrEqual(LEARN_SOURCE_LIMIT);
  expect(result.actions).toHaveLength(3);
  expect(result.actions[2]).toEqual({text:'넷째',kind:'routine',slot:'evening'});
  expect(result.cards).toEqual(analysis.cards);
 });

 test('too short text and empty answers are errors, not empty screens',async()=>{
  await expect(analyzeLearnLink('t','짧음')).rejects.toThrow('너무 짧아요');
  expect(invoke).not.toHaveBeenCalled();
  expect(()=>normalizeAnalysis({actions:[],cards:[]})).toThrow();
  expect(()=>normalizeAnalysis(null)).toThrow();
 });
});

describe('flow',()=>{
 const yt='https://youtu.be/dQw4w9WgXcQ';
 test('a YouTube link fetches its transcript, takes the video title, then analyzes',async()=>{
  fetchTranscript.mockResolvedValue({ok:true,videoId:'dQw4w9WgXcQ',title:'습관 영상',text:'자막 내용 '.repeat(20),lang:'ko'});
  invoke.mockResolvedValue(analysis);
  const {id}=await saveLearnLink(yt,SAVED);
  await processLearnLink(id);await flush();
  const link=learnLinks().find(l=>l.id===id)!;
  expect(link).toMatchObject({title:'습관 영상',textFrom:'transcript',source:'youtube'});
  expect(link.actions.map(a=>a.text)).toEqual(analysis.actions.map(a=>a.text));
  expect(link.cards).toHaveLength(2);
  expect(JSON.parse(mockStore.get(LEARN_LINKS_KEY)!)[0].id).toBe(id);
  expect(learnFlowState().busy).toEqual({});
  expect(await saveLearnLink(yt)).toEqual({id,existed:true});
 });

 test('no captions leaves a paste note; pasting then analyzes',async()=>{
  fetchTranscript.mockResolvedValue({ok:false,reason:'no_captions',videoId:'dQw4w9WgXcQ',title:'자막 없는 영상'});
  const {id}=await saveLearnLink(yt,SAVED);
  await flush();await flush();
  expect(learnFlowState().notes[id]).toBe(NOTE.noCaptions);
  expect(learnLinks()[0]).toMatchObject({title:'자막 없는 영상'});
  expect(linkStatus(learnLinks()[0])).toBe('needsText');
  invoke.mockResolvedValue(analysis);
  await expect(pasteAndAnalyze(id,'  기억나는 내용: 의지보다 환경을 먼저 바꾼다고 했다  ')).resolves.toBe(true);
  expect(learnLinks()[0]).toMatchObject({sourceText:'기억나는 내용: 의지보다 환경을 먼저 바꾼다고 했다',textFrom:'paste'});
  expect(learnFlowState().notes[id]).toBeUndefined();
 });

 test('Instagram is only saved; an AI failure keeps the text and shows why',async()=>{
  const {id}=await saveLearnLink('instagram.com/p/abc',SAVED);
  await flush();
  expect(fetchTranscript).not.toHaveBeenCalled();
  invoke.mockRejectedValue(new Error('AI 요청에 실패했어요.'));
  await expect(pasteAndAnalyze(id,'캡션 내용이 충분히 길어요. 오늘부터 해 봐요.')).resolves.toBe(false);
  expect(learnFlowState().notes[id]).toBe('AI 요청에 실패했어요.');
  expect(linkStatus(learnLinks()[0])).toBe('toAnalyze');
  invoke.mockResolvedValue(analysis);
  await expect(analyzeFor(id)).resolves.toBe(true);
  expect(linkStatus(learnLinks()[0] as LearnLink)).toBe('ready');
 });

 test('a bad address is refused',async()=>{
  await expect(saveLearnLink('그냥 글')).rejects.toThrow(NOTE.badUrl);
 });
});
