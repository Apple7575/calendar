// 한국어 라디오 화면 흐름(11/20): 라이브러리 칸 → 오늘 뉴스 → 15분 만들기 → 다 만들면 목록 → 회차 상세(보관·자세히) → 저장 공간.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.setTimeout(WARM_TIMEOUT);
// These flows use generated fixtures; the production MP3 modules are covered by asset validation.
jest.mock('../../assets/radio/ko/koRadioEpisodes',()=>({KO_BUNDLED_EPISODES:[]}));
const mockInvoke=jest.fn();
jest.mock('../lib/supabase',()=>({supabase:{functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));
jest.mock('expo-file-system/legacy',()=>({documentDirectory:'file:///docs/',EncodingType:{Base64:'base64'},makeDirectoryAsync:async()=>{},deleteAsync:async()=>{},writeAsStringAsync:async()=>{}}));
jest.mock('expo-blur',()=>{const R=require('react'),{View}=require('react-native');return {BlurView:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('expo-linear-gradient',()=>{const R=require('react'),{View}=require('react-native');return {LinearGradient:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../theme/ThemeContext',()=>{const {THEMES}=require('../theme/themes');return {ThemeOverride:({children}:any)=>children,useTheme:()=>THEMES[0]}});
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {Icon:()=>null,CardView:box,Page:({title,children,footer}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children,footer),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),
  Action:({label,onPress}:any)=>R.createElement(Text,{onPress},label),Link:({label,onPress}:any)=>R.createElement(Text,{testID:'link',onPress},label)};
});
jest.mock('../features/routine/RadioShadowing',()=>({RadioShadowing:()=>null}));
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Text}=require('react-native');return {MenuRow:({title,onPress}:any)=>R.createElement(Text,{onPress},title)};});
const mockRoutine:{data:any;dayKey:string}={data:{},dayKey:''};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const mockStart=jest.fn(async(..._a:any[])=>{});
const mockIdle={status:'idle',index:0,total:0,sentence:null,stalled:false,keepFailed:false,rate:1,endReason:null};
jest.mock('../lib/longRadioPlayer',()=>({setLongRadioMediaTitle:()=>{},LONG_RATES:[1,1.25,1.5,1.75,2],longRadioClipFraction:()=>0,longRadioState:()=>mockIdle,subscribeLongRadio:()=>()=>{},
 startLongRadio:(...a:any[])=>mockStart(...a),seekLongRadio:async()=>{},stopLongRadio:async()=>{},setLongRate:async()=>{},pauseLongRadio:async()=>{},playWordSound:async()=>{},resumeLongRadio:async()=>{},fakeLongResolver:()=>null,realLongResolver:()=>null}));
jest.mock('../lib/commuteRadioPlayer',()=>({stopRadio:async()=>{}}));
const mockTranscript=jest.fn(),mockNotes=jest.fn();
jest.mock('../lib/youtubeTranscript',()=>({youtubeVideoId:(u:string)=>u.includes('youtu')?'abcdefghijk':null,fetchYouTubeTranscript:(...a:unknown[])=>mockTranscript(...a)}));
jest.mock('../lib/speakingApi',()=>({askVideoNotes:(...a:unknown[])=>mockNotes(...a)}));
jest.mock('expo-clipboard',()=>({getStringAsync:async()=>''}));

const AsyncStorage=require('@react-native-async-storage/async-storage');
const {emptyData}=require('../lib/routineModel');
const {setSwitchesForTest}=require('../lib/featureSwitches');
const {LongRadioScreen}=require('../features/routine/LongRadioScreen');
const progressStore=require('../features/routine/radio/radioProgressStore');
const koStore=require('../lib/koRadioStore');
const renderer=require('react-test-renderer');

async function mount(e:React.ReactElement){let tree:any;await renderer.act(async()=>{tree=renderer.create(e)});return tree;}
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')).join(' ');
const byLabel=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function').at(-1);
const byText=(tree:any,label:string)=>{let n=tree.root.findAll((x:any)=>x.type===Text&&[x.props.children].flat().join('')===label)[0];while(n&&typeof n.props.onPress!=='function')n=n.parent;return n};
const press=async(node:any)=>renderer.act(async()=>{node.props.onPress()});
const flush=()=>renderer.act(async()=>{for(let i=0;i<20;i++)await Promise.resolve()});
const lines=Array.from({length:8},(_,i)=>({speaker:i%2?'소라':'하루',text:`오늘 소식 ${i}번이에요.`}));

beforeAll(async()=>{
 require('../features/routine/LongRadioPodcast');
 await warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm')));
},WARM_TIMEOUT);
beforeEach(async()=>{await AsyncStorage.clear();progressStore.resetRadioProgressForTest();setSwitchesForTest({});koStore.resetKoRadio();mockInvoke.mockReset();mockStart.mockClear();mockRoutine.data=emptyData();mockRoutine.dayKey='2026-11-20';
 require('../features/routine/radio/radioSession').resetRadioSessionForTest();});

test('library → 오늘 뉴스 → 15분 만들기 → ready episode with hidden sources, keep toggle; storage view shows MB',async()=>{
 mockInvoke.mockImplementation(async(_f:string,{body}:any)=>body.task==='ko_news'
  ?{data:{result:{title:'오늘의 금리 이야기',summary:['금리 동결'],lines,minutes:15,sources:[{title:'한국은행, 기준금리 동결',url:'https://www.yna.co.kr/view/1',press:'연합뉴스'}]}},error:null}
  :{data:{result:{audio:body.input.lines.map(()=>'A'.repeat(4000))}},error:null});
 const tree=await mount(React.createElement(LongRadioScreen,{navigation:{goBack:jest.fn()},route:{}}));
 expect(texts(tree)).toContain('한국어 라디오');
 // Korean programs are in their own section, not in the Japanese/English program rail
 expect(tree.root.findAll((n:any)=>n.props.testID==='ko-radio-section').length).toBeGreaterThan(0);
 await press(byLabel(tree,'오늘 뉴스 프로그램 소개'));
 expect(texts(tree)).toContain('오늘 10번 더 만들 수 있어요');
 await press(byLabel(tree,'오늘 뉴스 15분'));
 await flush();
 expect(mockInvoke.mock.calls[0][1].body.task).toBe('ko_news');
 const ep=koStore.koRadioState().episodes[0];
 expect(ep.status).toBe('ready');
 expect(ep.title).toMatch(/^\d{4}-\d{2}-\d{2} · 오늘의 금리 이야기$/);
 expect(texts(tree)).toContain('오늘 9번 더 만들 수 있어요');
 expect(texts(tree)).toContain('오늘의 금리 이야기');
 // open the episode detail: summary, keep switch, 자세히 (links only here)
 await press(byLabel(tree,ep.title+' 회차 상세'));
 expect(texts(tree)).not.toContain('한국은행, 기준금리 동결');
 await press(byLabel(tree,'자세히 펼치기'));
 expect(texts(tree)).toContain('한국은행, 기준금리 동결');
 const keep=byLabel(tree,'보관하기');expect(keep.props.accessibilityState.checked).toBe(false);
 await press(keep);
 expect(koStore.koRadioState().episodes[0].keep).toBe(true);
 // no word prep / shadowing for Korean
 expect(texts(tree)).not.toContain('듣기 전 단어');
 await renderer.act(async()=>tree.unmount());

 const again=await mount(React.createElement(LongRadioScreen,{navigation:{goBack:jest.fn()},route:{}}));
 const storage=again.root.findAll((n:any)=>typeof n.props.accessibilityLabel==='string'&&n.props.accessibilityLabel.startsWith('한국어 라디오 저장 공간')&&typeof n.props.onPress==='function').at(-1);
 expect(storage.props.accessibilityLabel).toMatch(/저장 공간 0\.0MB|저장 공간 \d/);
 await press(storage);
 expect(texts(again)).toContain('한국어 라디오 저장 공간');
 expect(texts(again)).toContain('오늘의 금리 이야기');
 await renderer.act(async()=>again.unmount());

 const manage=await mount(React.createElement(LongRadioScreen,{navigation:{goBack:jest.fn()},route:{}}));
 await press(byLabel(manage,'오늘 뉴스 프로그램 소개'));
 await press(byLabel(manage,ep.title+' 메뉴'));
 await press(byLabel(manage,'이 회차 지우기'));
 expect(texts(manage)).toContain('이 회차와 음성을 지울까요?');
 await press(byText(manage,'취소'));
 expect(koStore.koRadioState().episodes).toHaveLength(1);
 await press(byLabel(manage,ep.title+' 메뉴'));
 await press(byLabel(manage,'이 회차 지우기'));
 AsyncStorage.setItem.mockRejectedValueOnce(new Error('synthetic storage failure'));
 await press(byText(manage,'지우기'));
 await flush();
 expect(koStore.koRadioState().episodes).toHaveLength(1);
 expect(texts(manage)).toContain('회차를 지우지 못했어요.');
 await press(byText(manage,'지우기'));
 await flush();
 expect(koStore.koRadioState().episodes).toHaveLength(0);
 expect(texts(manage)).not.toContain('오늘의 금리 이야기');
 await renderer.act(async()=>manage.unmount());
});

test('topic program: length choice and new episode; old server message shows plainly',async()=>{
 mockInvoke.mockResolvedValue({data:null,error:{context:{status:400,json:async()=>({error:'unknown_task'})}}});
 const tree=await mount(React.createElement(LongRadioScreen,{navigation:{goBack:jest.fn()},route:{}}));
 await press(byLabel(tree,'개발자로 성장하기 프로그램 소개'));
 await press(byLabel(tree,'5분'));
 await press(byLabel(tree,'새 회차 만들기'));
 await flush();
 expect(mockInvoke.mock.calls[0][1].body).toMatchObject({task:'ko_episode',input:{topic:'dev',minutes:5}});
 expect(texts(tree)).toContain('한국어 라디오 서버가 아직 준비 중이에요.');
 await renderer.act(async()=>tree.unmount());
});

test('YouTube link → 한국어로: no captions → AI watches the video → Korean script goes to 영상으로 만든 라디오',async()=>{
 mockTranscript.mockResolvedValue({ok:false,reason:'no_captions',title:'아침 루틴 영상'});
 mockNotes.mockResolvedValue({title:'아침 루틴',text:'이 영상은 아침 다섯 시에 일어나는 루틴을 소개합니다. 물 마시기와 산책을 권합니다.'});
 let release:()=>void=()=>{};
 mockInvoke.mockImplementation(async(_f:string,{body}:any)=>body.task==='ko_link'?{data:{result:{title:'아침 루틴 이야기',summary:['물 한 잔'],lines,minutes:5}},error:null}
  :new Promise(r=>{release=()=>r({data:{result:{audio:body.input.lines.map(()=>'QQ==')}},error:null})}));
 const tree=await mount(React.createElement(LongRadioScreen,{navigation:{goBack:jest.fn()},route:{}}));
 await press(byLabel(tree,'영상으로 만든 라디오 프로그램 소개'));
 await press(byLabel(tree,'유튜브 링크로 만들기'));
 expect(texts(tree)).toContain('한국어 라디오로 들어요');
 const input=tree.root.findAll((n:any)=>n.props.accessibilityLabel==='유튜브 링크'&&typeof n.props.onChangeText==='function')[0];
 await renderer.act(async()=>input.props.onChangeText('https://youtu.be/abcdefghijk'));
 await press(byText(tree,'한국어 라디오 만들기'));
 await flush();
 expect(mockNotes).toHaveBeenCalledWith(expect.any(String),'abcdefghijk');
 expect(mockInvoke.mock.calls[0][1].body).toMatchObject({task:'ko_link',input:{title:'아침 루틴 영상',minutes:15}});
 expect(mockInvoke.mock.calls[0][1].body.input.sourceText).toContain('다섯 시');
 // back on the program page while the audio is being made
 expect(texts(tree)).toContain('음성 만드는 중이에요');
 await renderer.act(async()=>{release();for(let i=0;i<20;i++)await Promise.resolve()});
 expect(koStore.koRadioState().episodes[0]).toMatchObject({kind:'link',status:'ready',sourceTitle:'아침 루틴 영상'});
 expect(texts(tree)).toContain('아침 루틴 이야기');
 await renderer.act(async()=>tree.unmount());
});

// 대표님 11/20 #2E43M: 링크 붙이기 화면에서 일본어·한국어·영어 중 하나(구분 버튼 한 줄), 마지막에 고른 말을 기억.
test('link paste screen: 일본어 · 한국어 · 영어 in one row; English makes a B2~C1 draft through radio_script lang en and is remembered next time',async()=>{
 const linkStore=require('../lib/linkRadioStore');linkStore.resetLinkRadio();
 mockTranscript.mockResolvedValue({ok:true,videoId:'abcdefghijk',title:'Habits video',text:'This video explains how small habits add up over time.',lang:'en'});
 mockInvoke.mockImplementation(async(_f:string,{body}:any)=>({data:{result:{lang:'en',titleKo:'작은 습관',titleJa:'Small Habits',summary:['요약'],lines:[{speaker:'하루',ja:'Hello, and welcome back.',ko:'안녕하세요.'},{speaker:'소라',ja:'Thanks for having me.',ko:'고마워요.'}],words:[]}},error:null}));
 const el=()=>React.createElement(LongRadioScreen,{navigation:{goBack:jest.fn()},route:{}} as any);
 let tree=await mount(el());
 await press(byLabel(tree,'링크로 새 라디오 만들기'));
 const radios=()=>['일본어','한국어','영어'].map(l=>tree.root.findAll((n:any)=>n.props.accessibilityRole==='radio'&&n.props.accessibilityLabel===l&&typeof n.props.onPress==='function')[0]);
 expect(radios().every(Boolean)).toBe(true);
 expect(radios().map((r:any)=>r.props.accessibilityState.checked)).toEqual([true,false,false]); // first time: Japanese
 expect(texts(tree)).toContain('N2 이야기 라디오');
 await press(radios()[2]);
 expect(radios().map((r:any)=>r.props.accessibilityState.checked)).toEqual([false,false,true]);
 expect(texts(tree)).toContain('영어 라디오로 들어요');expect(texts(tree)).toContain('B2~C1');
 expect(texts(tree)).not.toContain('N2 이야기 라디오'); // an English episode does not go into the Japanese N2 program
 const input=tree.root.findAll((n:any)=>n.props.accessibilityLabel==='유튜브 링크'&&typeof n.props.onChangeText==='function')[0];
 await renderer.act(async()=>input.props.onChangeText('https://youtu.be/abcdefghijk'));
 await press(byText(tree,'AI로 대본 정리하기'));
 await flush();
 expect(mockInvoke.mock.calls[0][1].body).toMatchObject({task:'radio_script',input:{lang:'en',title:'Habits video'}});
 expect(linkStore.linkRadioState().episodes[0]).toMatchObject({lang:'en',status:'draft',title:'작은 습관'});
 // the script check screen talks about English, not Japanese
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='1번째 문장 영어').length).toBeGreaterThan(0);
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='1번째 문장 일본어')).toHaveLength(0);
 await renderer.act(async()=>tree.unmount());
 // next time the screen opens with English already chosen
 tree=await mount(el());
 await press(byLabel(tree,'링크로 새 라디오 만들기'));
 expect(radios().map((r:any)=>r.props.accessibilityState.checked)).toEqual([false,false,true]);
 await renderer.act(async()=>tree.unmount());
 linkStore.resetLinkRadio();
});
