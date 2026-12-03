// 오늘의 영상 Task 7: 앱 안 재생 화면(iframe 플레이어), 이어보기, 버튼 3개, 남은 시간 차감.
import React from 'react';
const renderer=require('react-test-renderer');

const mockInject=jest.fn();
jest.mock('react-native-webview',()=>{
 const R=require('react');
 const WebView=R.forwardRef((p:any,ref:any)=>{R.useImperativeHandle(ref,()=>({injectJavaScript:mockInject}));return R.createElement('WebView',p);});
 return {__esModule:true,default:WebView,WebView};
});
const mockStore:Record<string,string>={};
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:jest.fn(async(k:string)=>mockStore[k]??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore[k]=v}),removeItem:jest.fn(async(k:string)=>{delete mockStore[k]})}}));
let mockNative:any=null;
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({native:mockNative,refreshNative:jest.fn(async()=>{}),dayKey:'2026-11-15'})}));
jest.mock('../lib/screenTime',()=>({setScreenTimeVideoUse:jest.fn(async()=>{})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({isDark:false,colors:new Proxy({},{get:()=>'#111111'})})}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),button=({label,onPress,disabled}:any)=>R.createElement('Button',{label,onPress,disabled},label);
 return {Action:button,Link:button,Copy:({children}:any)=>R.createElement('Text',null,children),CardView:({children}:any)=>R.createElement('View',null,children),
  Notice:({children,tone}:any)=>R.createElement('Notice',{tone},children),LoadingState:({label}:any)=>R.createElement('Loading',{label}),
  EmptyState:({title}:any)=>R.createElement('Empty',{title}),Page:({children,title,right}:any)=>R.createElement('Page',{title},right,children)};
});
jest.mock('../lib/videos/videoApi',()=>({loadVideo:jest.fn(),saveWatch:jest.fn(async()=>{})}));

import {VideoPlayerScreen} from '../features/videos/VideoPlayerScreen';
import {VideoPreviewScreen} from '../features/videos/VideoPreviewScreen';
import {loadVideo,saveWatch} from '../lib/videos/videoApi';
import {embedHtml,parseEmbedMessage,allowEmbedNavigation,EMBED_ORIGIN} from '../lib/videos/youtubeEmbed';
import {saveVideoTimeException} from '../lib/videos/videoTimeException';

const card=(o:any={})=>({videoId:'v1',title:'좋은 영상',channelTitle:'채널',thumb:null,durationS:600,kind:'normal',status:'watching',positionS:120,watchedS:50,slot:'today',reason:null,day:'2026-11-15',rank:1,preview:null,category:null,...o});
const nav={goBack:jest.fn(),navigate:jest.fn()};
let tree:any;
const texts=()=>JSON.stringify(tree.toJSON());
const button=(label:string)=>tree.root.findAll((n:any)=>n.type==='Button'&&n.props.label===label)[0];
const web=()=>tree.root.findAll((n:any)=>n.type==='WebView')[0];
const post=async(msg:any)=>renderer.act(async()=>web().props.onMessage({nativeEvent:{data:JSON.stringify(msg)}}));
const open=async(c:any=card())=>{
 (loadVideo as jest.Mock).mockResolvedValue(c);
 await renderer.act(async()=>{tree=renderer.create(<VideoPlayerScreen route={{params:{videoId:'v1'}} as any} navigation={nav as any}/>)});
};

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{jest.clearAllMocks();jest.useFakeTimers();mockNative=null;for(const k of Object.keys(mockStore))delete mockStore[k];});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null;jest.useRealTimers();});

test('the preview saves and removes an exception for the displayed video',async()=>{
 (loadVideo as jest.Mock).mockResolvedValue(card());
 await renderer.act(async()=>{tree=renderer.create(<VideoPreviewScreen route={{params:{videoId:'v1'}} as any} navigation={nav as any}/>)});
 await renderer.act(async()=>button('이 영상 시간 제한 예외로 저장').props.onPress());
 expect(mockStore['videoTimeException:v1']).toBe('1');
 await renderer.act(async()=>button('시간 제한 다시 적용').props.onPress());
 expect(mockStore['videoTimeException:v1']).toBeUndefined();
});

test('an exempt video plays with an empty wallet and leaves the daily usage meter unchanged',async()=>{
 mockNative={enabled:true,rewardMode:true,day:'2026-11-15',grantedMinutes:10,consumedMinutes:10};
 await saveVideoTimeException('v1',true);
 await open();
 expect(texts()).toContain('이 영상은 시청 시간을 차감하지 않아요.');
 expect(web().props.source.html).toContain('autoplay:1');
 expect(web().props.onShouldStartLoadWithRequest({url:'https://www.youtube.com/embed/v2',isTopFrame:false})).toBe(false);
 expect(web().props.onShouldStartLoadWithRequest({url:'https://www.youtube.com/embed/v1?start=3',isTopFrame:false})).toBe(true);
 await post({type:'state',state:1,v:'v1'});
 await renderer.act(async()=>jest.advanceTimersByTime(61000));
 expect(mockStore['videoUseSeconds:2026-11-15']).toBeUndefined();
});

test('an exception for a different video leaves the wallet limit in force',async()=>{
 mockNative={enabled:true,rewardMode:true,day:'2026-11-15',grantedMinutes:10,consumedMinutes:10};
 await saveVideoTimeException('v2',true);
 await open();
 expect(texts()).toContain('남은 시간을 다 썼어요');
 expect(web().props.source.html).toContain('autoplay:0');
});

describe('youtubeEmbed',()=>{
 test('html uses the IFrame API with inline playback, the start second and our origin',()=>{
  const h=embedHtml('abc_DEF-12',95.7);
  expect(h).toContain('https://www.youtube.com/iframe_api');
  expect(h).toContain('"abc_DEF-12"');
  for(const s of ['playsinline:1','rel:0','modestbranding:1','start:95','autoplay:1',`origin:"${EMBED_ORIGIN}"`])expect(h.replace(/\s/g,'')).toContain(s);
  expect(h).toContain('ReactNativeWebView.postMessage');
  expect(embedHtml('x',0,false).replace(/\s/g,'')).toContain('autoplay:0');
  expect(embedHtml('</script><b>',0)).not.toContain('</script><b>');
 });
 test('the page sends back to this video when another one loads, and closes the end screen',()=>{
  // 만든 페이지의 스크립트를 가짜 YT 플레이어로 돌려 본다.
  const html=embedHtml('mine',30);
  const script=html.slice(html.indexOf('<script>')+8,html.indexOf('</script>'));
  const sent:any[]=[];let tickFn:()=>void=()=>{};let events:any;
  const player:any={vid:'mine',t:42,getVideoData:()=>({video_id:player.vid}),getCurrentTime:()=>player.t,cueVideoById:jest.fn((o:any)=>{player.vid=o.videoId;}),stopVideo:jest.fn()};
  const win:any={ReactNativeWebView:{postMessage:(m:string)=>sent.push(JSON.parse(m))}};
  const YT={Player:function(_id:string,o:any){events=o.events;return player;}};
  const ready=new Function('window','YT','setInterval',script+';return onYouTubeIframeAPIReady;')(win,YT,(f:()=>void)=>{tickFn=f;});
  ready();
  events.onStateChange({target:player,data:1});
  tickFn();
  expect(sent).toEqual([{type:'state',state:1,v:'mine'},{type:'time',t:42,v:'mine'}]);
  sent.length=0;
  // 일시정지 화면에서 다른 영상을 눌렀다: 그 영상의 상태·시간은 보내지 않고 이 영상으로 되돌린다.
  player.vid='other';player.t=500;
  events.onStateChange({target:player,data:1});
  expect(player.cueVideoById).toHaveBeenCalledWith({videoId:'mine',startSeconds:42});
  player.vid='other';
  tickFn();
  expect(sent).toEqual([{type:'state',state:2}]);
  expect(sent.some(m=>m.type==='time'||m.v==='other')).toBe(false);
  sent.length=0;
  // 끝나면 끝을 알리고 stopVideo로 관련 영상 끝 화면을 닫는다. 그 뒤 0초 같은 시간은 보내지 않는다.
  player.vid='mine';player.t=600;
  events.onStateChange({target:player,data:0});
  expect(player.stopVideo).toHaveBeenCalled();
  player.t=0;tickFn();
  expect(sent).toEqual([{type:'state',state:0,v:'mine'}]);
 });
 test('parseEmbedMessage reads the three kinds and rejects the rest',()=>{
  expect(parseEmbedMessage('{"type":"state","state":1}')).toEqual({type:'state',state:1});
  expect(parseEmbedMessage('{"type":"time","t":12.5}')).toEqual({type:'time',t:12.5});
  expect(parseEmbedMessage('{"type":"time","t":3,"v":"abc"}')).toEqual({type:'time',t:3,v:'abc'});
  expect(parseEmbedMessage('{"type":"error","code":150}')).toEqual({type:'error',code:150});
  expect(parseEmbedMessage('{"type":"time","t":"x"}')).toBeNull();
  expect(parseEmbedMessage('{"type":"other"}')).toBeNull();
  expect(parseEmbedMessage('not json')).toBeNull();
 });
 test('the page cannot leave for youtube.com',()=>{
  for(const u of ['about:blank',EMBED_ORIGIN+'/','https://www.youtube.com/embed/v1?start=3','https://www.youtube-nocookie.com/embed/v1','https://rr3---sn-abc.googlevideo.com/videoplayback'])expect(allowEmbedNavigation(u)).toBe(true);
  for(const u of ['https://www.youtube.com/watch?v=v1','https://youtube.com/@channel','https://m.youtube.com/','https://example.com/','https://evil.com/youtube.com/embed/x'])expect(allowEmbedNavigation(u)).toBe(false);
  // 플레이어 속 프레임(광고 등)은 화면을 떠나게 하지 못하지만, 유튜브 일반 페이지는 거기서도 막는다.
  expect(allowEmbedNavigation('https://googleads.g.doubleclick.net/pagead/x',false)).toBe(true);
  expect(allowEmbedNavigation('https://googleads.g.doubleclick.net/pagead/x',true)).toBe(false);
  for(const u of ['https://www.youtube.com/watch?v=v1','https://m.youtube.com/','https://youtu.be/v1','http://example.com/'])expect(allowEmbedNavigation(u,false)).toBe(false);
 });
});

describe('player screen',()=>{
 test('resumes from the saved position and shows the remaining balance',async()=>{
  mockNative={enabled:true,rewardMode:true,grantedMinutes:60,consumedMinutes:18};
  await open();
  const w=web();
  expect(w.props.source.baseUrl).toBe(EMBED_ORIGIN);
  expect(w.props.source.html.replace(/\s/g,'')).toContain('start:120');
  expect(w.props.allowsInlineMediaPlayback).toBe(true);
  expect(w.props.mediaPlaybackRequiresUserAction).toBe(false);
  expect(w.props.onShouldStartLoadWithRequest({url:'https://www.youtube.com/watch?v=v1',isTopFrame:true})).toBe(false);
  expect(w.props.onShouldStartLoadWithRequest({url:'https://www.youtube.com/embed/v1',isTopFrame:true})).toBe(true);
  expect(w.props.onShouldStartLoadWithRequest({url:'https://example.com/',isTopFrame:true})).toBe(false);
  expect(texts()).toContain('좋은 영상');
  expect(texts()).toContain('남은 시간 42분');
 });
 test('나중에 이어보기 saves watching with the position and the added playing seconds',async()=>{
  await open();
  await post({type:'state',state:1});
  await post({type:'time',t:125});
  await renderer.act(async()=>{jest.advanceTimersByTime(3000)});
  await renderer.act(async()=>button('나중에 이어보기').props.onPress());
  expect(saveWatch).toHaveBeenLastCalledWith('v1',{status:'watching',positionS:125,watchedS:53});
  expect(nav.goBack).toHaveBeenCalled();
 });
 test('관심 없음 and 시청 완료 save their status and go back',async()=>{
  await open();
  await renderer.act(async()=>button('관심 없음').props.onPress());
  expect(saveWatch).toHaveBeenLastCalledWith('v1',{status:'not_interested',positionS:120,watchedS:50});
  await renderer.act(async()=>tree.unmount());tree=null;
  await open();
  await post({type:'time',t:590});
  await renderer.act(async()=>button('시청 완료').props.onPress());
  expect(saveWatch).toHaveBeenLastCalledWith('v1',{status:'done',positionS:590,watchedS:50});
  expect(nav.goBack).toHaveBeenCalledTimes(2);
 });
 test('saves the position every 10 playing seconds, and not while paused',async()=>{
  await open();
  await post({type:'state',state:2});
  await renderer.act(async()=>{jest.advanceTimersByTime(15000)});
  expect(saveWatch).not.toHaveBeenCalled();
  await post({type:'state',state:1});
  await post({type:'time',t:130});
  await renderer.act(async()=>{jest.advanceTimersByTime(10000)});
  expect(saveWatch).toHaveBeenCalledWith('v1',{status:'watching',positionS:130,watchedS:60});
 });
 test('a button press while its save is still running never sends a later watching write',async()=>{
  await open();
  await post({type:'state',state:1});
  await renderer.act(async()=>{jest.advanceTimersByTime(9000)});
  expect(saveWatch).not.toHaveBeenCalled();
  for(const status of ['done','not_interested']){
   (saveWatch as jest.Mock).mockClear();
   (saveWatch as jest.Mock).mockImplementationOnce(()=>new Promise(()=>{}));
   await renderer.act(async()=>button(status==='done'?'시청 완료':'관심 없음').props.onPress());
   await renderer.act(async()=>{jest.advanceTimersByTime(25000)});
   expect((saveWatch as jest.Mock).mock.calls.map(([,p]:any)=>p.status)).toEqual([status]);
   if(status==='done'){await renderer.act(async()=>tree.unmount());tree=null;await open();await post({type:'state',state:1});await renderer.act(async()=>{jest.advanceTimersByTime(9000)});}
  }
 });
 test('the end asks for 시청 완료 and does not complete by itself',async()=>{
  await open();
  await post({type:'state',state:0});
  expect(texts()).toContain('다 봤으면 시청 완료를 눌러 주세요');
  expect(saveWatch).not.toHaveBeenCalledWith('v1',expect.objectContaining({status:'done'}));
 });
 test('no time left pauses the player and says so',async()=>{
  mockNative={enabled:true,rewardMode:true,grantedMinutes:30,consumedMinutes:30};
  await open();
  expect(texts()).toContain('남은 시간을 다 썼어요');
  expect(mockInject).toHaveBeenCalledWith(expect.stringContaining('pauseVideo'));
  mockInject.mockClear();
  await post({type:'state',state:1});
  expect(mockInject).toHaveBeenCalledWith(expect.stringContaining('pauseVideo'));
 });
 test('opening with no time left does not autoplay',async()=>{
  mockNative={enabled:true,rewardMode:true,grantedMinutes:30,consumedMinutes:30};
  await open();
  expect(web().props.source.html.replace(/\s/g,'')).toContain('autoplay:0');
 });
 test('without reward mode there is no balance line and nothing pauses',async()=>{
  mockNative={enabled:true,rewardMode:false,grantedMinutes:0,consumedMinutes:30};
  await open();
  expect(texts()).not.toContain('남은 시간');
  expect(mockInject).not.toHaveBeenCalled();
 });
 test('time and state of another video are never saved against this one',async()=>{
  await open();
  await post({type:'state',state:1,v:'v1'});
  await post({type:'time',t:130,v:'v1'});
  await post({type:'time',t:999,v:'other'});
  await renderer.act(async()=>button('나중에 이어보기').props.onPress());
  expect(saveWatch).toHaveBeenLastCalledWith('v1',expect.objectContaining({positionS:130}));
 });
 test('나중에 이어보기 on a done video keeps it done (no status sent)',async()=>{
  await open(card({status:'done',positionS:0}));
  await post({type:'time',t:40});
  await renderer.act(async()=>button('나중에 이어보기').props.onPress());
  expect(saveWatch).toHaveBeenLastCalledWith('v1',{positionS:40,watchedS:50});
 });
 test('a blocked embed says it cannot play inside the app',async()=>{
  await open();
  await post({type:'error',code:150});
  expect(texts()).toContain('이 영상은 앱 안에서 재생할 수 없어요');
 });
});
