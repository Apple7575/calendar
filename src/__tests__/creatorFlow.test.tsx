// 11/19 유튜버 연습 화면 흐름: 찍기 → 사진 앱 저장(추가 전용) → 캐시 지우기 → 돌아보기, 음성 인식 실패·침묵 → 시간 넘기기,
// 따라 하기(자막 없음 → AI 받아 적기) → 비공개 대본·유튜브 버튼 숨김. 카메라·사진·음성 인식은 모두 가짜.
import React from 'react';

const mockKv=new Map<string,string>();
const mockInvoke=jest.fn();
const mockNav={replace:jest.fn(),goBack:jest.fn(),navigate:jest.fn()};
const mockTimed=jest.fn();
const mockMedia={requestPermissionsAsync:jest.fn(async(_w?:boolean)=>({granted:true,canAskAgain:true})),saveToLibraryAsync:jest.fn(async(_u:string)=>{})};
const mockFs={getInfoAsync:jest.fn(async()=>({exists:true,size:120*1048576})),deleteAsync:jest.fn(async()=>{})};
const mockCam={record:jest.fn(),stop:jest.fn(),resolve:null as null|((v:{uri:string})=>void)};
const mockLinking={openURL:jest.fn(async()=>{}),openSettings:jest.fn(async()=>{})};
type L=(e:any)=>void;
const mockSpeech={
 listeners:new Map<string,Set<L>>(),available:true,granted:true,started:0,stopped:0,
 emit(name:string,e?:any){for(const l of [...(this.listeners.get(name)??[])])l(e)},
};
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockKv.get(k)??null,setItem:async(k:string,v:string)=>{mockKv.set(k,v)},removeItem:async(k:string)=>{mockKv.delete(k)}}}));
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:async()=>({data:{user:{id:'u'}},error:null})},functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));
jest.mock('../lib/youtubeTranscript',()=>({...jest.requireActual('../lib/youtubeTranscript'),fetchYouTubeTimedTranscript:(...a:unknown[])=>mockTimed(...a)}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>require('../theme/themes').getTheme('dark')}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('expo-blur',()=>{const {View}=require('react-native');return {BlurView:()=><View/>}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('expo-constants',()=>({__esModule:true,default:{appOwnership:null}}));
jest.mock('expo-av',()=>({Audio:{setAudioModeAsync:jest.fn(async()=>{})}}));
jest.mock('../lib/commuteRadioPlayer',()=>({pauseRadio:jest.fn(async()=>{})}));
jest.mock('../lib/longRadioPlayer',()=>({pauseLongRadio:jest.fn(async()=>{})}));
jest.mock('../lib/focusNoisePlayer',()=>({setFocusNoise:jest.fn(async()=>{})}));
jest.mock('../lib/focusNoise',()=>({playbackAudioMode:()=>({})}));
jest.mock('@react-navigation/native',()=>({...jest.requireActual('@react-navigation/native'),useNavigation:()=>mockNav}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({ready:true,dayKey:'2026-11-19'})}));
jest.mock('expo-media-library',()=>({requestPermissionsAsync:(w:boolean)=>mockMedia.requestPermissionsAsync(w),saveToLibraryAsync:(u:string)=>mockMedia.saveToLibraryAsync(u)}));
jest.mock('expo-file-system/legacy',()=>({getInfoAsync:(...a:unknown[])=>(mockFs.getInfoAsync as any)(...a),deleteAsync:(...a:unknown[])=>(mockFs.deleteAsync as any)(...a)}));
jest.mock('expo-camera',()=>{
 const React=require('react'),{View}=require('react-native');
 const CameraView=React.forwardRef((props:any,ref:any)=>{
  React.useImperativeHandle(ref,()=>({
   recordAsync:(o:any)=>{mockCam.record(o);return new Promise(res=>{mockCam.resolve=res})},
   stopRecording:()=>{mockCam.stop();const r=mockCam.resolve;mockCam.resolve=null;r?.({uri:'file:///cache/Camera/take1.mov'})},
   getSupportedFeatures:()=>({toggleRecordingAsyncAvailable:false,isModernBarcodeScannerAvailable:false}),
   toggleRecordingAsync:async()=>{},
  }));
  React.useEffect(()=>{props.onCameraReady?.()},[]);
  return <View testID="camera"/>;
 });
 const ok=()=>[{granted:true,canAskAgain:true,status:'granted'},jest.fn()];
 return {CameraView,useCameraPermissions:ok,useMicrophonePermissions:ok};
});
jest.mock('expo-speech-recognition',()=>({ExpoSpeechRecognitionModule:{
 isRecognitionAvailable:()=>mockSpeech.available,
 supportsOnDeviceRecognition:()=>true,
 requestPermissionsAsync:async()=>({granted:mockSpeech.granted}),
 getStateAsync:async()=>'inactive',
 start:(o:any)=>{mockSpeech.started++;(mockSpeech as any).lastOptions=o;setTimeout(()=>mockSpeech.emit('audiostart',{}),0)},
 stop:()=>{mockSpeech.stopped++;mockSpeech.emit('end')},
 abort:()=>{mockSpeech.emit('end')},
 addListener:(name:string,fn:L)=>{if(!mockSpeech.listeners.has(name))mockSpeech.listeners.set(name,new Set());mockSpeech.listeners.get(name)!.add(fn);return {remove:()=>mockSpeech.listeners.get(name)!.delete(fn)}},
}}));

const renderer=require('react-test-renderer');
const RN=require('react-native');
const store=require('../features/creator/creatorStore');
const {CreatorRecordScreen,CreatorReviewScreen,CreatorFollowScreen,CreatorScriptScreen}=require('../features/creator/screens');
const {CreatorHome}=require('../features/creator/CreatorHome');
const {FOLLOW_REASON}=require('../features/creator/creatorSpeech');

const SCRIPT_TEXT='퇴근하고 딱 1시간, 저는 매일 코딩을 해요. 오늘이 30일째예요. 회사 끝나면 솔직히 너무 피곤하죠.';
const seed=(extra:object={})=>mockKv.set('creator.state.v1',JSON.stringify({v:1,
 scripts:[{id:'s1',title:'내 첫 쇼츠',kind:'mine',parts:[{id:'p1',label:'훅',text:SCRIPT_TEXT}],createdAt:'2026-11-19T00:00:00.000Z',updatedAt:'2026-11-19T00:00:00.000Z'},
  {id:'f1',title:'아침 5시',kind:'follow',parts:[{id:'q1',text:'알람 없이 다섯 시에 일어나요.',at:0}],source:{videoId:'abcdefghijk',via:'captions',originalSeconds:58},createdAt:'2026-11-19T00:00:00.000Z',updatedAt:'2026-11-19T00:00:00.000Z'}],
 takes:[],prefs:{size:22,follow:'auto',countdown:false,spm:320},...extra}));

let root:any;
const nav=mockNav;
const flush=async()=>{for(let i=0;i<12;i++)await renderer.act(async()=>{await Promise.resolve()})};
const advance=async(ms:number)=>{await renderer.act(async()=>{jest.advanceTimersByTime(ms)});await flush()};
const mount=async(el:React.ReactElement)=>{await renderer.act(async()=>{root=renderer.create(el)});await flush()};
const by=(label:string)=>root.root.findAll((n:any)=>n.props.accessibilityLabel===label&&(n.props.onPress||n.props.onChangeText))[0];
const press=async(label:string)=>{const b=by(label);if(!b)throw new Error('no '+label+' in '+text());await renderer.act(async()=>{b.props.onPress()});await flush()};
const text=()=>JSON.stringify(root.toJSON());
const saved=()=>JSON.parse(mockKv.get('creator.state.v1')!);

beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{
 jest.useFakeTimers();
 mockKv.clear();store.resetCreatorStore();mockInvoke.mockReset();mockTimed.mockReset();
 Object.values(mockMedia).forEach(f=>f.mockClear());mockFs.deleteAsync.mockClear();mockCam.record.mockClear();mockCam.stop.mockClear();mockCam.resolve=null;
 mockSpeech.listeners.clear();mockSpeech.available=true;mockSpeech.granted=true;mockSpeech.started=0;mockSpeech.stopped=0;
 Object.values(nav).forEach(f=>f.mockClear());
 jest.spyOn(RN.Linking,'openURL').mockImplementation(mockLinking.openURL as any);
 jest.spyOn(RN.Linking,'openSettings').mockImplementation(mockLinking.openSettings as any);
 mockLinking.openURL.mockClear();
});
afterEach(async()=>{if(root)await renderer.act(async()=>root.unmount());root=undefined;jest.useRealTimers();jest.restoreAllMocks()});

const recordScreen=(scriptId='s1')=><CreatorRecordScreen navigation={nav as any} route={{key:'r',name:'CreatorRecord',params:{scriptId}} as any}/>;

describe('record → save → review',()=>{
 test('follows the voice, saves to Photos with add-only permission, deletes the cache file and opens the review',async()=>{
  seed();
  await mount(recordScreen());
  await press('촬영 시작');
  expect(mockMedia.requestPermissionsAsync).toHaveBeenCalledWith(true);
  expect(mockCam.record).toHaveBeenCalledWith({maxDuration:60});
  expect(mockSpeech.started).toBe(0); // 음성 인식은 녹화 시작 300ms 뒤
  await advance(350);
  expect(mockSpeech.started).toBe(1);
  expect((mockSpeech as any).lastOptions).toMatchObject({lang:'ko-KR',continuous:true,interimResults:true,requiresOnDeviceRecognition:true,
   iosCategory:{category:'playAndRecord',categoryOptions:['defaultToSpeaker','mixWithOthers'],mode:'videoRecording'}});
  expect((mockSpeech as any).lastOptions.recordingOptions).toBeUndefined();
  await advance(2000);
  await renderer.act(async()=>{mockSpeech.emit('result',{isFinal:false,results:[{transcript:'퇴근하고 딱 1시간 저는',segments:[]}]})});
  await flush();
  const cur=root.root.findAll((n:any)=>n.props.testID==='prompt-current')[0];
  expect(JSON.stringify(cur.props.children.map((c:any)=>[c.props.children,c.props.style.color]))).toContain('퇴근하고');
  await advance(4000);
  await renderer.act(async()=>{mockSpeech.emit('result',{isFinal:true,results:[{transcript:'퇴근하고 딱 1시간 저는 매일 코딩을 해요 음 오늘이 30일째예요',segments:[
   {segment:'퇴근하고',startTimeMillis:100,endTimeMillis:600},{segment:'음',startTimeMillis:3000,endTimeMillis:3200},{segment:'오늘이',startTimeMillis:5000,endTimeMillis:5400}]}]})});
  await flush();
  expect(text()).not.toContain(FOLLOW_REASON.silent);
  await advance(2000);
  await press('끝내기');
  await flush();
  expect(mockCam.stop).toHaveBeenCalled();
  expect(mockMedia.saveToLibraryAsync).toHaveBeenCalledWith('file:///cache/Camera/take1.mov');
  expect(mockFs.deleteAsync).toHaveBeenCalledWith('file:///cache/Camera/take1.mov',{idempotent:true});
  const take=saved().takes[0];
  expect(take).toMatchObject({scriptId:'s1',kind:'mine',n:1,saved:true,sizeBytes:120*1048576});
  expect(take.seconds).toBeGreaterThanOrEqual(8);
  expect(take.stats.recognized).toBe(true);expect(take.stats.followMode).toBe('voice');expect(take.stats.spm).toBeGreaterThan(0);
  expect(take.stats.skipped.map((s:any)=>s.text).join()).toContain('회사 끝나면');
  expect(take.stats.hesitations.some((h:any)=>h.kind==='filler'&&h.word==='음')).toBe(true);
  expect(nav.replace).toHaveBeenCalledWith('CreatorReview',{takeId:take.id});
  // 서버로는 아무것도 보내지 않는다(영상·목소리).
  expect(mockInvoke).not.toHaveBeenCalled();

  await renderer.act(async()=>root.unmount());
  await mount(<CreatorReviewScreen navigation={nav as any} route={{key:'v',name:'CreatorReview',params:{takeId:take.id}} as any}/>);
  expect(text()).toContain('사진 앱에 저장됨');expect(text()).toContain('분당');expect(text()).toContain('빠뜨린 부분');
  expect(by('유튜브 앱 열기')).toBeDefined();
  await press('빠뜨린 부분 1곳 펼치기');
  expect(text()).toContain('회사 끝나면');
  await press('유튜브 앱 열기');
  expect(mockLinking.openURL).toHaveBeenCalledWith('youtube://');
  expect(nav.navigate).toHaveBeenCalledWith('CreatorAfter',{takeId:take.id});
 });
 test('photo permission denied: does not record, says why and links to Settings',async()=>{
  seed();mockMedia.requestPermissionsAsync.mockResolvedValueOnce({granted:false,canAskAgain:false});
  await mount(recordScreen());
  await press('촬영 시작');
  expect(mockCam.record).not.toHaveBeenCalled();
  expect(text()).toContain('사진 추가 권한이 필요해요');
  await press('설정 열기');
  expect(mockLinking.openSettings).toHaveBeenCalled();
 });
 test('restart discards the file and goes back to ready',async()=>{
  seed();
  await mount(recordScreen());
  await press('촬영 시작');await advance(400);
  await press('처음부터');
  expect(mockFs.deleteAsync).toHaveBeenCalledWith('file:///cache/Camera/take1.mov',{idempotent:true});
  expect(mockMedia.saveToLibraryAsync).not.toHaveBeenCalled();
  expect(by('촬영 시작')).toBeDefined();
  expect(saved().takes).toEqual([]);
 });
});

describe('recognition failure → time-based scroll',()=>{
 test('a recognition error switches to time scroll with a note; tapping the prompter advances; review says why there are no numbers',async()=>{
  seed();
  await mount(recordScreen());
  await press('촬영 시작');await advance(400);
  await renderer.act(async()=>{mockSpeech.emit('error',{error:'audio-capture',message:'x'})});await flush();
  expect(text()).toContain(FOLLOW_REASON.failed);
  expect(text()).toContain('분당 320자');
  const before=root.root.findAll((n:any)=>n.props.testID==='prompt-current')[0];
  const firstLine=JSON.stringify(before.props.children.map((c:any)=>c.props.children));
  await press('다음 줄로 넘기기');
  const after=root.root.findAll((n:any)=>n.props.testID==='prompt-current')[0];
  expect(JSON.stringify(after.props.children.map((c:any)=>c.props.children))).not.toBe(firstLine);
  await press('빠르게');
  expect(saved().prefs.spm).toBe(340);
  await advance(5000);
  await press('끝내기');await flush();
  const take=saved().takes[0];
  expect(take.stats.followMode).toBe('time');expect(take.stats.recognized).toBe(false);
  await renderer.act(async()=>root.unmount());
  await mount(<CreatorReviewScreen navigation={nav as any} route={{key:'v',name:'CreatorReview',params:{takeId:take.id}} as any}/>);
  expect(text()).toContain('목표 속도');expect(text()).toContain('길이와 목표 속도만');expect(text()).not.toContain('빠뜨린 부분');
 });
 test('silence: no result for a while switches too',async()=>{
  seed();
  await mount(recordScreen());
  await press('촬영 시작');await advance(400);
  await advance(5000);
  expect(text()).not.toContain(FOLLOW_REASON.silent);
  await advance(5000);
  expect(text()).toContain(FOLLOW_REASON.silent);
 });
 test('speech permission denied: records anyway and scrolls by time',async()=>{
  seed();mockSpeech.granted=false;
  await mount(recordScreen());
  await press('촬영 시작');await advance(400);
  expect(mockCam.record).toHaveBeenCalled();
  expect(text()).toContain(FOLLOW_REASON.denied);
 });
});

describe('follow scripts stay private',()=>{
 test('no captions → AI transcript → practice saves a follow script; its review hides the YouTube button',async()=>{
  mockTimed.mockResolvedValueOnce({ok:false,reason:'no_captions',videoId:'abcdefghijk'});
  mockInvoke.mockResolvedValueOnce({data:{title:'아침 5시에 일어나는 개발자',language:'ko',segments:[{start:0,end:4,text:'알람 없이 다섯 시에 일어난 지 백일째예요.'},{start:4,end:9,text:'처음 한 달은 정말 힘들었어요.'}]},error:null});
  await mount(<CreatorFollowScreen navigation={nav as any} route={{key:'f',name:'CreatorFollow'} as any}/>);
  await renderer.act(async()=>{by('유튜브 영상 링크').props.onChangeText('https://youtube.com/shorts/abcdefghijk')});
  await press('대본 가져오기');
  expect(mockInvoke.mock.calls[0][1].body).toEqual({mode:'transcript',videoId:'abcdefghijk'});
  expect(text()).toContain('AI가 받아 적어서 틀린 곳이 있을 수 있어요');
  expect(text()).toContain('따라 하기 · 비공개');expect(text()).toContain('0:04');
  await press('이 대본으로 연습하기');
  const s=saved().scripts[0];
  expect(s).toMatchObject({kind:'follow',source:{videoId:'abcdefghijk',via:'ai'}});
  expect(nav.replace).toHaveBeenCalledWith('CreatorRecord',{scriptId:s.id});
 });
 test('import a follow script as my own script to edit',async()=>{
  mockTimed.mockResolvedValueOnce({ok:true,videoId:'abcdefghijk',title:'영상',lang:'ko',lines:[{start:0,text:'하나 둘 셋.'}]});
  await mount(<CreatorFollowScreen navigation={nav as any} route={{key:'f',name:'CreatorFollow'} as any}/>);
  await renderer.act(async()=>{by('유튜브 영상 링크').props.onChangeText('youtu.be/abcdefghijk')});
  await press('대본 가져오기');
  expect(mockInvoke).not.toHaveBeenCalled();
  expect(text()).toContain('자막이 있어서 건너뛰었어요');
  await press('내 대본으로 가져와 고치기');
  const s=saved().scripts[0];
  expect(s.kind).toBe('mine');expect(s.parts[0].text).toBe('하나 둘 셋.');expect(s.parts[0].at).toBeUndefined();
  expect(nav.replace).toHaveBeenCalledWith('CreatorScript',{id:s.id});
 });
 test('review of a follow take: no YouTube button, original link instead',async()=>{
  seed({takes:[{id:'t1',scriptId:'f1',scriptTitle:'아침 5시',kind:'follow',n:3,at:'2026-11-19T07:40:00.000Z',seconds:52,saved:true,stats:{recognized:true,spm:318,skipped:[],hesitations:[],followMode:'voice'}}]});
  await mount(<CreatorReviewScreen navigation={nav as any} route={{key:'v',name:'CreatorReview',params:{takeId:'t1'}} as any}/>);
  expect(by('유튜브 앱 열기')).toBeUndefined();
  expect(text()).toContain('연습 영상이라 유튜브 버튼은 보이지 않아요');
  expect(text()).toContain('원본 0:58보다 6초 짧아요');
  await press('원본 영상 보기');
  expect(mockLinking.openURL).toHaveBeenCalledWith('https://www.youtube.com/watch?v=abcdefghijk');
 });
});

describe('script editing and home',()=>{
 test('every line can be edited and saved; AI polish only when pressed',async()=>{
  seed();
  await mount(<CreatorScriptScreen navigation={nav as any} route={{key:'s',name:'CreatorScript',params:{id:'s1'}} as any}/>);
  expect(mockInvoke).not.toHaveBeenCalled();
  await press('1번째 줄 고치기');
  await renderer.act(async()=>{by('1번째 줄 고치기').props.onChangeText('고친 첫 줄이에요.')});
  await press('저장');
  expect(saved().scripts.find((s:any)=>s.id==='s1').parts[0].text).toBe('고친 첫 줄이에요.');
  expect(by('이 대본으로 찍기')).toBeDefined();
  mockInvoke.mockResolvedValueOnce({data:{title:'새 제목',parts:[{label:'훅',text:'훅이에요.'},{label:'본론',text:'본론이에요.'},{label:'마무리',text:'마무리예요.'}],seconds:10},error:null});
  await renderer.act(async()=>{by('하고 싶은 말').props.onChangeText('퇴근하고 코딩')});
  const alert=jest.spyOn(RN.Alert,'alert').mockImplementation((_t:any,_m:any,buttons:any)=>buttons[1].onPress());
  await press('다시 다듬기');
  expect(alert).toHaveBeenCalled();
  expect(mockInvoke.mock.calls[0][1].body).toMatchObject({mode:'script',notes:'퇴근하고 코딩',seconds:50});
  expect(text()).toContain('훅 · 처음 3초');expect(text()).toContain('쇼츠 60초 안에 들어가요');
 });
 test('home shows the streak, scripts with badges and recent takes',async()=>{
  seed({takes:[{id:'t1',scriptId:'s1',scriptTitle:'내 첫 쇼츠',kind:'mine',n:1,at:new Date().toISOString(),seconds:52,saved:true,sizeBytes:120*1048576,stats:{recognized:false,skipped:[],hesitations:[],followMode:'time'}}]});
  await mount(<CreatorHome/>);
  expect(text()).toContain('링크로 따라 하기');expect(text()).toContain('내 대본 쓰기');
  expect(text()).toContain('따라 하기 · 비공개');expect(text()).toContain('내 대본');
  expect(text()).toContain('오늘 1번 찍었어요');
 });
});
