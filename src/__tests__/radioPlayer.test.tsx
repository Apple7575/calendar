// 긴 라디오 팟캐스트식 전체 플레이어·속도 말풍선·⋯ 메뉴·대기열·자동 다음 회차·잠자기·미니 플레이어(스펙 5, 6, 8, 9, 10).
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('expo-blur',()=>{const R=require('react'),{View}=require('react-native');return {BlurView:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('expo-linear-gradient',()=>{const R=require('react'),{View}=require('react-native');return {LinearGradient:({children}:any)=>R.createElement(View,null,children)}});
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../theme/ThemeContext',()=>{const {THEMES}=require('../theme/themes');return {ThemeOverride:({children}:any)=>children,useTheme:()=>THEMES[0]}});
jest.mock('../../assets/radio/ko/koRadioEpisodes',()=>({KO_BUNDLED_EPISODES:[]}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),{Text,View}=require('react-native');
 const box=({children}:any)=>R.createElement(View,null,children);
 return {Icon:()=>null,CardView:box,Page:({title,children,footer}:any)=>R.createElement(View,null,R.createElement(Text,null,title),children,footer),Copy:({children}:any)=>R.createElement(Text,null,children),Notice:({children}:any)=>R.createElement(Text,null,children),
  Action:({label,accessibilityLabel,disabled,onPress}:any)=>R.createElement(Text,{testID:'action',accessibilityLabel,disabled,onPress:disabled?undefined:onPress},label),Link:({label,onPress}:any)=>R.createElement(Text,{testID:'link',onPress},label)};
});
jest.mock('../features/routine/RadioShadowing',()=>({RadioShadowing:()=>null}));
jest.mock('../features/routine/experience',()=>{const R=require('react'),{Text}=require('react-native');return {MenuRow:({title,onPress}:any)=>R.createElement(Text,{onPress},title)};});
const mockRoutine:{data:any;dayKey:string}={data:{},dayKey:''};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
const snap=(o:any={})=>({status:'idle',index:0,total:51,sentence:null,stalled:false,keepFailed:false,rate:1,loading:false,error:null,endReason:null,...o});
const mockPlayer={listeners:new Set<()=>void>(),emit(){mockPlayer.listeners.forEach(fn=>fn())},state:snap() as any,start:jest.fn(async(..._a:any[])=>{}),seek:jest.fn(async(..._a:any[])=>{}),stop:jest.fn(async()=>{}),pause:jest.fn(async()=>{}),rate:jest.fn(async(..._a:any[])=>{}),title:jest.fn((..._a:any[])=>{})};
jest.mock('../lib/longRadioPlayer',()=>({setLongRadioMediaTitle:(...a:any[])=>mockPlayer.title(...a),LONG_RATES:[1,1.25,1.5,1.75,2],longRadioClipFraction:()=>0,longRadioState:()=>mockPlayer.state,subscribeLongRadio:(fn:()=>void)=>{mockPlayer.listeners.add(fn);return()=>{mockPlayer.listeners.delete(fn)}},startLongRadio:(...a:any[])=>mockPlayer.start(...a),seekLongRadio:(...a:any[])=>mockPlayer.seek(...a),stopLongRadio:()=>mockPlayer.stop(),
 setLongRate:(...a:any[])=>mockPlayer.rate(...a),pauseLongRadio:()=>mockPlayer.pause(),playWordSound:async()=>{},resumeLongRadio:async()=>{},fakeLongResolver:()=>null,realLongResolver:()=>null}));
jest.mock('../lib/commuteRadioPlayer',()=>({stopRadio:async()=>{}}));

const AsyncStorage=require('@react-native-async-storage/async-storage');
const {n3Deck}=require('../lib/n3Deck');
const {emptyData,mergePublishedDeck}=require('../lib/routineModel');
const {setSwitchesForTest}=require('../lib/featureSwitches');
const {LongRadioScreen}=require('../features/routine/LongRadioScreen');
const store=require('../features/routine/radio/radioProgressStore');
const settings=require('../features/routine/radio/radioSettingsStore');
const model=require('../features/routine/radio/radioPodcastModel');
const sleepTimer=require('../features/routine/radio/SleepTimer');
const session=require('../features/routine/radio/radioSession');
const popover=require('../features/routine/radio/GlassPopover');
const renderer=require('react-test-renderer');
const nav={goBack:jest.fn()};
const el=()=>React.createElement(LongRadioScreen,{navigation:nav,route:{}});
const now=new Date('2026-11-10T08:00:00+09:00');
const programs=()=>require('../lib/longRadio').longRadioPrograms();
const n2=(id:string)=>programs().find((p:any)=>p.id===id);

async function mount(e:React.ReactElement){let tree:any;await renderer.act(async()=>{tree=renderer.create(e)});return tree;}
const texts=(tree:any)=>tree.root.findAllByType(Text).map((t:any)=>[t.props.children].flat().join(''));
const byLabel=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onPress==='function').at(-1);
const switchOf=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.props.accessibilityLabel===label&&typeof n.props.onValueChange==='function').at(-1);
const press=async(node:any)=>renderer.act(async()=>{node.props.onPress()});
const update=async(tree:any,state:any)=>{mockPlayer.state=state;await renderer.act(async()=>{mockPlayer.emit();tree.update(el())})};
const playingAt=(ep:any,index:number,o:any={})=>snap({status:'playing',sentence:ep.sentences[index],index,total:ep.sentences.length,...o});
/** PanResponder handlers: one move of (dx,dy) over dt ms, then release. */
async function drag(node:any,dx:number,dy:number,dt:number){
 const track=(x:number,y:number,t:number,active:boolean)=>({touchActive:active,startPageX:0,startPageY:0,startTimeStamp:0,currentPageX:x,currentPageY:y,currentTimeStamp:t,previousPageX:0,previousPageY:0,previousTimeStamp:0});
 const ev=(x:number,y:number,t:number,active:boolean)=>({nativeEvent:{pageX:x,pageY:y,locationX:x,locationY:y,touches:[],changedTouches:[],timestamp:t},touchHistory:{numberActiveTouches:active?1:0,indexOfSingleActiveTouch:0,mostRecentTimeStamp:t,touchBank:[track(x,y,t,active)]}});
 await renderer.act(async()=>{node.props.onResponderGrant(ev(0,0,0,true));node.props.onResponderMove(ev(dx,dy,dt,true));node.props.onResponderRelease(ev(dx,dy,dt,false))});
 // closing slides the player off the bottom first (FullPlayer SLIDE_OUT_MS), then collapses
 await renderer.act(async()=>{await new Promise(r=>setTimeout(r,300))});
}
beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>require('../features/routine/radio/radioSession').resetRadioSessionForTest());
beforeEach(async()=>{await AsyncStorage.clear();store.resetRadioProgressForTest();settings.resetRadioSettingsForTest();setSwitchesForTest({});mockPlayer.state=snap();Object.values(mockPlayer).forEach((f:any)=>typeof f==='function'&&f.mockClear?.());mockRoutine.data=mergePublishedDeck(emptyData(),n3Deck,now);mockRoutine.dayKey='2026-11-10';});

test('speed bubble: 1× opens a row of rate circles above it; picking one sets the rate and closes it',async()=>{
 const ep=n2('n2-03');mockPlayer.state=playingAt(ep,2);const tree=await mount(el());
 await press(byLabel(tree,'재생 배속'));
 const options=()=>tree.root.findAll((n:any)=>n.props.accessibilityRole==='radio'&&typeof n.props.onPress==='function');
 expect(options().map((n:any)=>n.props.accessibilityLabel)).toEqual(['1배','1.25배','1.5배','1.75배','2배']);
 expect(options()[0].props.accessibilityState).toEqual({checked:true});
 expect(texts(tree).join(' ')).toContain('바깥을 누르면 닫혀요');
 await press(byLabel(tree,'1.5배'));
 expect(mockPlayer.rate).toHaveBeenCalledWith(1.5);expect(options()).toHaveLength(0);
 await press(byLabel(tree,'재생 배속'));await press(byLabel(tree,'배속 닫기'));expect(options()).toHaveLength(0);
 expect(mockPlayer.seek).not.toHaveBeenCalled();expect(mockPlayer.start).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
},WARM_TIMEOUT);

test('full player: chapter bar, times, 4 bottom icons; 보기 설정 popover drives 한글 뜻 보기',async()=>{
 const ep=n2('n2-09');mockPlayer.state=playingAt(ep,3);const tree=await mount(el());
 const bar=tree.root.find((n:any)=>n.props.accessibilityLabel==='재생 구간 진행'&&n.props.accessibilityRole==='adjustable');
 expect(bar.props.accessibilityValue.text).toBe(`4 / ${ep.sentences.length}문장`);
 for(const label of ['대본 열기','따라 말하기 열기','보기 설정','대기열 열기','잠자기 타이머','플레이어 접기','플레이어 메뉴'])expect(byLabel(tree,label)).toBeTruthy();
 expect(tree.root.findAll((n:any)=>n.props.accessibilityRole==='tab')).toHaveLength(0);
 await press(byLabel(tree,'보기 설정'));
 expect(texts(tree).join(' ')).toContain('대본 보기 설정');expect(switchOf(tree,'큰 글자')).toBeUndefined();
 expect(switchOf(tree,'한글 뜻 보기').props.value).toBe(false);
 await renderer.act(async()=>switchOf(tree,'한글 뜻 보기').props.onValueChange(true));
 await press(byLabel(tree,'보기 설정 닫기'));
 await press(byLabel(tree,'대본 열기'));
 expect(texts(tree).join(' ')).toContain(ep.sentences[0].ko);
 await renderer.act(async()=>tree.unmount());
});

test('⋯ menu: icons and items work (word save, transcript, mark done, program, close player)',async()=>{
 const ep=n2('n2-04');mockPlayer.state=playingAt(ep,2);const tree=await mount(el());
 await press(byLabel(tree,'플레이어 메뉴'));
 const all=texts(tree).join(' ');
 for(const t of ['단어장에 저장','따라 말하기','대본','다 들은 회차로 표시','회차로 이동','프로그램으로 이동','듣기 전 단어','자동으로 다음 회차','플레이어 닫기'])expect(all).toContain(t);
 await press(byLabel(tree,'단어장에 저장'));
 expect(tree.root.findAll((n:any)=>n.props.accessibilityLabel==='저장할 단어').length).toBeGreaterThan(0);
 await press(byText(tree,'취소'));
 await press(byLabel(tree,'플레이어 메뉴'));await press(byLabel(tree,'다 들은 회차로 표시'));
 expect(store.radioProgressState()['n2-04']).toMatchObject({furthest:ep.sentences.length});
 await press(byLabel(tree,'플레이어 메뉴'));await press(byLabel(tree,'대본'));
 expect(byLabel(tree,'대본 닫기')).toBeTruthy();
 await press(byLabel(tree,'플레이어 메뉴'));await press(byLabel(tree,'프로그램으로 이동'));
 expect(texts(tree).join(' ')).toContain('N2 · 일본어 · 에피소드');expect(byLabel(tree,`${ep.title} 회차 상세`)).toBeTruthy(); // program page
 expect(byLabel(tree,'전체 플레이어 열기')).toBeTruthy();
 await press(byLabel(tree,'전체 플레이어 열기'));
 await press(byLabel(tree,'플레이어 메뉴'));await press(byLabel(tree,'플레이어 닫기'));
 expect(mockPlayer.stop).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});
const textOf=(n:any)=>n.findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')).join('');
const byText=(tree:any,label:string)=>tree.root.findAll((n:any)=>typeof n.props.onPress==='function'&&textOf(n)===label)[0];

test('⋯ on library rows and the detail page open the episode menu; 다 들음 shows on the card',async()=>{
 const ep=n2('n2-01');store.resetRadioProgressForTest({'n2-02':{pos:3,furthest:4,at:10}});
 const tree=await mount(el());
 await press(byLabel(tree,`${n2('n2-02').title} 메뉴`));
 expect(texts(tree).join(' ')).toContain('다 들은 회차로 표시');expect(texts(tree).join(' ')).not.toContain('플레이어 닫기');
 await press(byLabel(tree,'다 들은 회차로 표시'));
 expect(store.radioProgressState()['n2-02'].furthest).toBe(n2('n2-02').sentences.length);
 store.resetRadioProgressForTest({'n2-01':{pos:0,furthest:ep.sentences.length,at:10},'n2-02':{pos:2,furthest:3,at:20}});
 await renderer.act(async()=>{mockPlayer.emit();tree.update(el())});
 await press(byLabel(tree,'일본어 긴 라디오 · N2 프로그램 소개'));
 expect(texts(tree).join(' ')).toContain('다 들음');
 await press(byLabel(tree,`${ep.title} 회차 상세`));
 await press(byLabel(tree,`${ep.title} 메뉴`));
 expect(texts(tree).join(' ')).not.toContain('회차로 이동');expect(texts(tree).join(' ')).toContain('프로그램으로 이동');
 await renderer.act(async()=>tree.unmount());
});

test('library: an episode in 이어 듣기 is not repeated in 새 에피소드; rows and cards expose a VoiceOver play action',async()=>{
 const tree=await mount(el());
 const cardIds=tree.root.findAll((n:any)=>n.props.testID==='continue-card'&&typeof n.props.onPress==='function').map((n:any)=>n.props.accessibilityLabel);
 const rows=tree.root.findAll((n:any)=>typeof n.props.accessibilityLabel==='string'&&n.props.accessibilityLabel.endsWith('회차 상세')&&n.props.testID!=='continue-card'&&typeof n.props.onPress==='function'&&Array.isArray(n.props.accessibilityActions));
 for(const r of rows)expect(cardIds).not.toContain(r.props.accessibilityLabel);
 const card=tree.root.findAll((n:any)=>n.props.testID==='continue-card'&&typeof n.props.onAccessibilityAction==='function')[0];
 expect(card.props.accessibilityActions.map((a:any)=>a.name)).toEqual(['play','menu']);
 await renderer.act(async()=>card.props.onAccessibilityAction({nativeEvent:{actionName:'play'}}));
 expect(mockPlayer.start).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});

test('focus timer: pills look disabled and a tap explains instead of doing nothing',async()=>{
 mockRoutine.data={...emptyData(),bookTimer:{id:'t',subject:'수학',startedAt:'2026-11-10T00:00:00Z',phase:'focus',endsAt:0,remaining:60,running:true}};
 const tree=await mount(el());
 const pill=byLabel(tree,`${n2('n2-01').title} 듣기`);
 expect(pill.props.accessibilityState).toEqual({disabled:true});
 await press(pill);
 expect(mockPlayer.start).not.toHaveBeenCalled();
 const all=texts(tree).join(' ');expect(all).toContain('지금은 들을 수 없어요');expect(all).not.toContain('공부 타이머가 집중 중이에요'); // one notice, not two
 mockRoutine.data=mergePublishedDeck(emptyData(),n3Deck,now);await renderer.act(async()=>tree.update(el())); // focus ended
 expect(texts(tree).join(' ')).not.toContain('지금은 들을 수 없어요');
 await renderer.act(async()=>tree.unmount());
});

test('queue: ☰ shows 계속 재생 with the next episodes; tapping one plays it',async()=>{
 const ep=n2('n2-02');mockPlayer.state=playingAt(ep,1);const tree=await mount(el());
 await press(byLabel(tree,'대기열 열기'));
 expect(texts(tree).join(' ')).toContain('계속 재생');
 const next=n2('n2-03');expect(byLabel(tree,`${n2('n2-01').title} 재생`)).toBeUndefined();
 expect(texts(tree).join(' ')).toContain(model.queueMeta(next));expect(model.queueMeta(next)).toMatch(/^\d+문장 · /);
 await press(byLabel(tree,`${next.title} 재생`));
 expect(mockPlayer.start).toHaveBeenCalledWith(next.sentences,expect.anything(),0);
 await renderer.act(async()=>tree.unmount());
});

test('episode end: auto-next plays the next episode; with it off (⋯ switch) it stops',async()=>{
 const ep=n2('n2-05'),last=ep.sentences.length-1;
 store.resetRadioProgressForTest({'n2-06':{pos:2,furthest:3,at:1}});
 mockPlayer.state=playingAt(ep,last);let tree=await mount(el());
 await update(tree,snap({endReason:'finished'}));
 expect(store.radioProgressState()['n2-05'].furthest).toBe(ep.sentences.length);
 expect(mockPlayer.start).toHaveBeenCalledWith(n2('n2-06').sentences,expect.anything(),2);
 await renderer.act(async()=>tree.unmount());
 mockPlayer.start.mockClear();
 mockPlayer.state=playingAt(ep,last);tree=await mount(el());
 await press(byLabel(tree,'플레이어 메뉴'));
 expect(switchOf(tree,'자동으로 다음 회차').props.value).toBe(true);
 await renderer.act(async()=>switchOf(tree,'자동으로 다음 회차').props.onValueChange(false));
 expect(settings.radioSettingsState().autoNext).toBe(false);
 expect(JSON.parse(await AsyncStorage.getItem(settings.RADIO_SETTINGS_KEY))).toMatchObject({autoNext:false});
 await update(tree,snap({endReason:'finished'}));
 expect(mockPlayer.start).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

// #BWBS4: 반복 끔 → 한 편 반복 → 목록 반복. ⋯ 메뉴와 대기열 머리에서 바꾸고, 저장된다.
test('repeat: 한 편 반복 plays the same episode again from the start; 목록 반복 loops from the last episode to the first',async()=>{
 const ep=n2('n2-05'),last=ep.sentences.length-1;
 mockPlayer.state=playingAt(ep,last);let tree=await mount(el());
 await press(byLabel(tree,'플레이어 메뉴'));
 const repeatBtn=()=>byLabel(tree,'반복');
 expect(repeatBtn().props.accessibilityValue).toEqual({text:'끔'});
 await press(repeatBtn());
 expect(settings.radioSettingsState().repeat).toBe('one');
 expect(JSON.parse(await AsyncStorage.getItem(settings.RADIO_SETTINGS_KEY))).toMatchObject({repeat:'one'});
 await renderer.act(async()=>switchOf(tree,'자동으로 다음 회차').props.onValueChange(false));
 await update(tree,snap({endReason:'finished'}));
 expect(mockPlayer.start).toHaveBeenCalledWith(ep.sentences,expect.anything(),0);
 await renderer.act(async()=>tree.unmount());
 mockPlayer.start.mockClear();
 const {radioCollections}=require('../features/routine/radioPodcast');
 const col=radioCollections(programs()).find((c:any)=>c.episodes.some((e:any)=>e.id==='n2-05'));
 const end=col.episodes[col.episodes.length-1],first=col.episodes[0];
 store.resetRadioProgressForTest({[first.id]:{pos:2,furthest:3,at:1}});
 mockPlayer.state=playingAt(end,end.sentences.length-1);tree=await mount(el());
 await press(byLabel(tree,'대기열 열기'));
 const queueRepeat=()=>byLabel(tree,'반복');
 expect(queueRepeat().props.accessibilityValue).toEqual({text:'한 편 반복'});
 await press(queueRepeat());
 expect(settings.radioSettingsState().repeat).toBe('all');
 expect(byLabel(tree,`${first.title} 재생`)).toBeTruthy(); // 목록 반복: 끝 다음에 첫 회차가 보인다
 await update(tree,snap({endReason:'finished'}));
 expect(mockPlayer.start).toHaveBeenCalledWith(first.sentences,expect.anything(),0);
 await renderer.act(async()=>tree.unmount());
});

test('finish only on endReason finished: ✕ (플레이어 닫기), focus-timer stop, failure and watchdog do not mark done',async()=>{
 const ep=n2('n2-07'),last=ep.sentences.length-1;
 mockPlayer.state=playingAt(ep,last);const tree=await mount(el());
 await press(byLabel(tree,'잠자기 타이머'));await press(byLabel(tree,'30분 뒤 멈춤'));
 await press(byLabel(tree,'플레이어 메뉴'));await press(byLabel(tree,'플레이어 닫기'));
 // even if the player claims a natural end right after our stop, the stopping guard wins
 await update(tree,snap({endReason:'finished'}));
 expect(store.radioProgressState()['n2-07'].furthest).toBe(ep.sentences.length-1); // entering the last sentence is not 다 들음 (I1)
 expect(store.radioProgressState()['n2-07'].pos).toBe(last); // not reset to 0 = not finished
 expect(mockPlayer.start).not.toHaveBeenCalled(); // no auto-next
 expect(session.radioSessionState().sleep.kind).toBe('off'); // a stale timer never pauses later playback
 for(const end of [null,'failed'] as const){
  store.resetRadioProgressForTest();
  session.setRadioSleep(sleepTimer.sleepAfter(30));
  await update(tree,playingAt(ep,last));await update(tree,snap({endReason:end,error:end?'x':null}));
  expect(store.radioProgressState()['n2-07'].pos).toBe(last);expect(mockPlayer.start).not.toHaveBeenCalled();
  expect(session.radioSessionState().sleep.kind).toBe('off');
 }
 store.resetRadioProgressForTest();
 session.setRadioSleep(sleepTimer.sleepAtEnd());
 await update(tree,playingAt(ep,last));await update(tree,playingAt(ep,last,{status:'paused',stalled:true,endReason:'stuck'}));
 expect(store.radioProgressState()['n2-07'].pos).toBe(last);expect(session.radioSessionState().sleep.kind).toBe('off');
 const open=byLabel(tree,'전체 플레이어 열기');if(open)await press(open);expect(texts(tree).join(' ')).toContain('소리가 끊겨서 멈췄어요');
 await renderer.act(async()=>tree.unmount());
});

test('sleep timer: 15분 pauses once the time has passed (checked on player ticks); 회차 끝 stops auto-next',async()=>{
 const ep=n2('n2-02');let t=1_000_000;const clock=jest.spyOn(Date,'now').mockImplementation(()=>t);
 mockPlayer.state=playingAt(ep,1);const tree=await mount(el());
 await press(byLabel(tree,'잠자기 타이머'));await press(byLabel(tree,'15분 뒤 멈춤'));
 expect(byLabel(tree,'잠자기 타이머').props.accessibilityValue.text).toBe('15분 남음');
 t+=14*60000;await update(tree,playingAt(ep,2));expect(mockPlayer.pause).not.toHaveBeenCalled();
 t+=61000;await update(tree,playingAt(ep,3));expect(mockPlayer.pause).toHaveBeenCalledTimes(1);
 expect(byLabel(tree,'잠자기 타이머').props.accessibilityValue.text).toBe('꺼짐');
 await press(byLabel(tree,'잠자기 타이머'));await press(byLabel(tree,'회차 끝에 멈춤'));
 expect(byLabel(tree,'잠자기 타이머').props.accessibilityValue.text).toBe('회차 끝');
 await update(tree,playingAt(ep,ep.sentences.length-1));await update(tree,snap({endReason:'finished'}));
 expect(mockPlayer.start).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
 clock.mockRestore();
});

test('mini player: swipe down on the player minimises, tap opens full, swipe left closes',async()=>{
 const ep=n2('n2-08');mockPlayer.state=playingAt(ep,0);const tree=await mount(el());
 const handle=()=>tree.root.findAll((n:any)=>n.props.testID==='player-drag'&&typeof n.props.onResponderRelease==='function')[0];
 await drag(handle(),0,40,1000);expect(byLabel(tree,'전체 플레이어 열기')).toBeUndefined();
 await drag(handle(),0,100,1000);expect(byLabel(tree,'전체 플레이어 열기')).toBeTruthy();
 expect(texts(tree).join(' ')).toContain(ep.title);expect(texts(tree).join(' ')).toContain('일본어 긴 라디오 · N2 · ');
 await press(byLabel(tree,'전체 플레이어 열기'));expect(byLabel(tree,'다음 문장')).toBeTruthy();
 await drag(handle(),0,40,20);expect(byLabel(tree,'전체 플레이어 열기')).toBeTruthy(); // fast flick
 const mini=()=>tree.root.findAll((n:any)=>n.props.testID==='mini-player'&&typeof n.props.onResponderRelease==='function')[0];
 await drag(mini(),-40,0,1000);expect(mockPlayer.stop).not.toHaveBeenCalled();
 await drag(mini(),-100,0,1000);expect(mockPlayer.stop).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});

test('sleep timer and episode end keep working after leaving the radio screen',async()=>{
 const ep=n2('n2-02');let t=5_000_000;const clock=jest.spyOn(Date,'now').mockImplementation(()=>t);
 mockPlayer.state=playingAt(ep,1);let tree=await mount(el());
 await press(byLabel(tree,'잠자기 타이머'));await press(byLabel(tree,'15분 뒤 멈춤'));
 await renderer.act(async()=>tree.unmount());
 t+=16*60000;mockPlayer.state=playingAt(ep,2);await renderer.act(async()=>{mockPlayer.emit()});
 expect(mockPlayer.pause).toHaveBeenCalledTimes(1);expect(store.radioProgressState()['n2-02'].pos).toBe(2);
 clock.mockRestore();
 const last=ep.sentences.length-1;
 mockPlayer.state=playingAt(ep,last);await renderer.act(async()=>{mockPlayer.emit()});
 mockPlayer.state=snap({endReason:'finished'});await renderer.act(async()=>{mockPlayer.emit()});
 expect(store.radioProgressState()['n2-02']).toMatchObject({pos:0,furthest:ep.sentences.length});
 expect(mockPlayer.start).toHaveBeenCalledWith(n2('n2-03').sentences,expect.anything(),0);
 tree=await mount(el());await renderer.act(async()=>tree.unmount());
});

test('transcript: dragging the handle down minimises like the full player',async()=>{
 const ep=n2('n2-09');mockPlayer.state=playingAt(ep,0);const tree=await mount(el());
 await press(byLabel(tree,'대본 열기'));
 const drag0=tree.root.findAll((n:any)=>n.props.testID==='player-drag'&&typeof n.props.onResponderRelease==='function')[0];
 await drag(drag0,0,120,1000);
 expect(byLabel(tree,'전체 플레이어 열기')).toBeTruthy();
 await renderer.act(async()=>tree.unmount());
});

// #DAWRU: 손잡이를 끌면 위 카드만이 아니라 대본 목록까지 시트 전체가 같이 내려온다.
test('transcript: while dragging the handle the whole sheet (card, list and controls) moves together',async()=>{
 const ep=n2('n2-09');mockPlayer.state=playingAt(ep,0);const tree=await mount(el());
 await press(byLabel(tree,'대본 열기'));
 const handle=tree.root.findAll((n:any)=>n.props.testID==='player-drag'&&typeof n.props.onResponderMove==='function')[0];
 const track=(y:number,t:number)=>({touchActive:true,startPageX:0,startPageY:0,startTimeStamp:0,currentPageX:0,currentPageY:y,currentTimeStamp:t,previousPageX:0,previousPageY:0,previousTimeStamp:0});
 const ev=(y:number,t:number)=>({nativeEvent:{pageX:0,pageY:y,locationX:0,locationY:y,touches:[],changedTouches:[],timestamp:t},touchHistory:{numberActiveTouches:1,indexOfSingleActiveTouch:0,mostRecentTimeStamp:t,touchBank:[track(y,t)]}});
 await renderer.act(async()=>{handle.props.onResponderGrant(ev(0,0));handle.props.onResponderMove(ev(50,500))});
 const flat=(st:any):any=>Array.isArray(st)?Object.assign({},...st.map(flat)):st??{};
 const moved=tree.root.findAll((n:any)=>typeof n.type==='string'&&(flat(n.props.style).transform??[]).some((t:any)=>t.translateY===50));
 expect(moved.length).toBeGreaterThan(0);
 const sheet=moved[0];
 expect(sheet.findAll((n:any)=>n.props.testID==='transcript-dock').length).toBeGreaterThan(0);
 expect(sheet.findAll((n:any)=>n.props.testID==='player-drag').length).toBeGreaterThan(0);
 await renderer.act(async()=>{handle.props.onResponderRelease(ev(50,500))});
 await renderer.act(async()=>tree.unmount());
});

// #PRVVZ: 손잡이를 끌어내리면 같은 배경색이 아니라 뒤에 이전 화면(목록)이 보여야 한다. 플레이어 바탕(그라데이션)도 시트와 같이 내려간다.
test.each([['재생',null],['대본','대본 열기']] as const)('%s: dragging the handle shows the previous screen behind, the whole player (background too) moves, short drag springs back, long drag closes without touching playback',async(_name,open)=>{
 const ep=n2('n2-09');mockPlayer.state=playingAt(ep,0);const tree=await mount(el());
 if(open)await press(byLabel(tree,open));
 mockPlayer.stop.mockClear();mockPlayer.pause.mockClear();mockPlayer.start.mockClear();mockPlayer.seek.mockClear();
 const behind=()=>tree.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='player-behind');
 expect(behind()).toHaveLength(0); // not drawn while the player just sits there (no extra work per sentence)
 const handle=()=>tree.root.findAll((n:any)=>n.props.testID==='player-drag'&&typeof n.props.onResponderMove==='function')[0];
 const track=(y:number,t:number,active=true)=>({touchActive:active,startPageX:0,startPageY:0,startTimeStamp:0,currentPageX:0,currentPageY:y,currentTimeStamp:t,previousPageX:0,previousPageY:0,previousTimeStamp:0});
 const ev=(y:number,t:number,active=true)=>({nativeEvent:{pageX:0,pageY:y,locationX:0,locationY:y,touches:[],changedTouches:[],timestamp:t},touchHistory:{numberActiveTouches:active?1:0,indexOfSingleActiveTouch:0,mostRecentTimeStamp:t,touchBank:[track(y,t,active)]}});
 await renderer.act(async()=>{handle().props.onResponderGrant(ev(0,0));handle().props.onResponderMove(ev(50,500))});
 // the previous screen (library) is behind the sheet, not touchable and hidden from VoiceOver while it peeks
 expect(behind()).toHaveLength(1);
 expect(behind()[0].findAllByType(Text).map((t:any)=>[t.props.children].flat().join('')).join(' ')).toContain('긴 라디오');
 expect(behind()[0].props.pointerEvents).toBe('none');expect(behind()[0].props.accessibilityElementsHidden).toBe(true);
 expect(behind()[0].findAll((n:any)=>n.props.testID==='player-shell')).toHaveLength(0);
 // the moving part holds the player background, so nothing of the player stays in place
 const flat=(st:any):any=>Array.isArray(st)?Object.assign({},...st.map(flat)):st??{};
 const moved=tree.root.findAll((n:any)=>typeof n.type==='string'&&(flat(n.props.style).transform??[]).some((t:any)=>t.translateY===50));
 expect(moved.length).toBeGreaterThan(0);
 expect(moved[0].findAll((n:any)=>n.props.testID==='player-shell').length).toBeGreaterThan(0);
 // not far enough: back in place, still the full player
 await renderer.act(async()=>{handle().props.onResponderRelease(ev(50,500,false))});
 expect(byLabel(tree,'전체 플레이어 열기')).toBeUndefined();expect(handle()).toBeTruthy();
 // far enough: closes to the mini player, the radio keeps playing
 await drag(handle(),0,160,1000);
 expect(byLabel(tree,'전체 플레이어 열기')).toBeTruthy();expect(behind()).toHaveLength(0);
 for(const fn of [mockPlayer.stop,mockPlayer.pause,mockPlayer.start,mockPlayer.seek])expect(fn).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

// #PRVVZ: 따라 말하기(RadioShadowing)도 같은 MinimizeSheet를 쓴다. 바깥(LongRadioPodcast)이 끌기를 맡으면 시트는 스스로 움직이지 않고 손잡이만 넘겨받는다.
test('MinimizeSheet inside the player overlay hands the drag to the outer sheet (shadowing uses the same sheet)',async()=>{
 const {MinimizeSheet,SheetDragContext}=require('../features/routine/radio/FullPlayer');const h:any=React.createElement;
 const outer={onResponderMove:jest.fn(),onResponderGrant:jest.fn()};
 const body=(drag:any)=>React.createElement(View,{testID:'drag-area',...drag});
 const inside=await mount(h(SheetDragContext.Provider,{value:outer},h(MinimizeSheet,{onCollapse:jest.fn()},body)));
 const area=inside.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='drag-area')[0];
 expect(area.props.onResponderMove).toBe(outer.onResponderMove);
 const sheet=inside.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='player-sheet')[0];
 expect([sheet.props.style].flat().some((st:any)=>st&&st.transform)).toBe(false);
 await renderer.act(async()=>inside.unmount());
 // alone (no outer overlay) it still moves by itself, as before
 const alone=await mount(h(MinimizeSheet,{onCollapse:jest.fn()},body));
 const own=alone.root.findAll((n:any)=>typeof n.type==='string'&&n.props.testID==='drag-area')[0];
 expect(typeof own.props.onResponderMove).toBe('function');expect(own.props.onResponderMove).not.toBe(outer.onResponderMove);
 await renderer.act(async()=>alone.unmount());
});

test('popover placement: clamps inside the safe area and flips when there is no room',()=>{
 const screen={w:390,h:844},ins=popover.SAFE_INSETS;
 // ⋯ near the bottom (episode row): no room above the home indicator -> flips above the button
 const low=popover.placePopover({anchor:{x:330,y:760,w:44,h:44},place:'below',align:'right',width:248,height:430,screen});
 expect(low.flipped).toBe(true);expect(low.top+430).toBeLessThanOrEqual(760);
 // ⋯ near the top: stays below
 const high=popover.placePopover({anchor:{x:330,y:60,w:44,h:44},place:'below',align:'right',width:248,height:300,screen});
 expect(high).toMatchObject({top:114,flipped:false});expect(high.right).toBe(12);
 // too tall for either side: clamped between the safe top and the home indicator
 const tall=popover.placePopover({anchor:{x:20,y:400,w:44,h:44},place:'above',align:'left',width:256,height:700,screen});
 expect(tall.top).toBeGreaterThanOrEqual(ins.top+12);expect(tall.top+700).toBeLessThanOrEqual(844-ins.bottom-12+1);expect(tall.left).toBe(14);
 // speed bubble above 1×: stays above
 const bubble=popover.placePopover({anchor:{x:24,y:700,w:44,h:44},place:'above',align:'left',width:256,height:92,screen});
 expect(bubble).toMatchObject({top:598,flipped:false});
 // above with no room above (button under the status bar) -> flips below
 expect(popover.placePopover({anchor:{x:24,y:60,w:44,h:44},place:'above',align:'left',width:256,height:92,screen})).toMatchObject({top:114,flipped:true});
 // full-player menu: fixed near the top over the art (mockup top 96)
 expect(popover.placePopover({anchor:null,place:'below',align:'right',width:248,height:430,screen,fixedTop:49}).top).toBe(96);
 // never off the right edge
 expect(popover.placePopover({anchor:{x:380,y:100,w:10,h:10},place:'below',align:'left',width:256,height:100,screen}).left).toBe(390-256-12);
});

test('settings: a toggle before the load wins; a corrupt value is replaced by defaults once',async()=>{
 await AsyncStorage.setItem(settings.RADIO_SETTINGS_KEY,JSON.stringify({autoNext:true}));
 settings.resetRadioSettingsForTest({},false);
 const task=settings.setRadioAutoNext(false);
 expect(settings.radioSettingsState().autoNext).toBe(false);
 await settings.loadRadioSettings();expect(settings.radioSettingsState().autoNext).toBe(false);
 await task;expect(JSON.parse(await AsyncStorage.getItem(settings.RADIO_SETTINGS_KEY))).toEqual({autoNext:false,repeat:'off',shadowRate:1});
 await AsyncStorage.setItem(settings.RADIO_SETTINGS_KEY,'{oops');
 settings.resetRadioSettingsForTest({},false);await settings.loadRadioSettings();
 expect(settings.radioSettingsState().autoNext).toBe(true);
 expect(JSON.parse(await AsyncStorage.getItem(settings.RADIO_SETTINGS_KEY))).toEqual({autoNext:true,repeat:'off',shadowRate:1});
 // 반복·따라 말하기 속도: 저장된 값을 읽고, 이상한 값은 기본값
 expect(settings.parseRadioSettings({autoNext:false,repeat:'all',shadowRate:1.5})).toEqual({autoNext:false,repeat:'all',shadowRate:1.5});
 expect(settings.parseRadioSettings({repeat:'one',shadowRate:.3}).shadowRate).toBe(1);
 expect(settings.parseRadioSettings({repeat:'zzz',shadowRate:9})).toEqual({autoNext:true,repeat:'off',shadowRate:1});
});

test('swipe thresholds and sleep helpers',()=>{
 expect(model.shouldMinimize(80,0)).toBe(true);expect(model.shouldMinimize(79,0.1)).toBe(false);expect(model.shouldMinimize(30,1.2)).toBe(true);expect(model.shouldMinimize(5,2)).toBe(false);
 expect(model.shouldCloseMini(-80,0)).toBe(true);expect(model.shouldCloseMini(-40,-0.2)).toBe(false);expect(model.shouldCloseMini(-30,-1)).toBe(true);expect(model.shouldCloseMini(60,1)).toBe(false);
 const s=sleepTimer.sleepAfter(30,0);expect(sleepTimer.sleepDue(s,30*60000-1)).toBe(false);expect(sleepTimer.sleepDue(s,30*60000)).toBe(true);
 expect(sleepTimer.sleepLabel(s,0)).toBe('30분 남음');expect(sleepTimer.sleepAllowsNext(sleepTimer.sleepAtEnd())).toBe(false);
});

describe('progress store',()=>{
 afterEach(()=>jest.useRealTimers());
 test('writes are throttled to ~2s and a pause flushes at once',async()=>{
  await new Promise(r=>setTimeout(r,30)); // earlier screens' unmount flushes settle first
  await AsyncStorage.clear();store.resetRadioProgressForTest();
  jest.useFakeTimers();
  store.recordRadioPosition('n2-01',3,30);
  expect(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY)).toBeNull();
  await jest.advanceTimersByTimeAsync(1900);expect(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY)).toBeNull();
  await jest.advanceTimersByTimeAsync(200);
  expect(JSON.parse(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY))['n2-01'].pos).toBe(3);
  store.recordRadioPosition('n2-01',4,30);
  await store.flushRadioProgress(); // what the screen does on pause
  expect(JSON.parse(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY))['n2-01'].pos).toBe(4);
 });
 test('pause in the player flushes without waiting',async()=>{
  const ep=n2('n2-03');mockPlayer.state=playingAt(ep,5);const tree=await mount(el());
  expect(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY)).toBeNull();
  await update(tree,playingAt(ep,5,{status:'paused'}));
  expect(JSON.parse(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY))['n2-03'].pos).toBe(5);
  await renderer.act(async()=>tree.unmount());
 });
 test('load merges per episode (furthest = max) and never flushes before the load settles',async()=>{
  await AsyncStorage.setItem(store.RADIO_PROGRESS_KEY,JSON.stringify({a:{pos:1,furthest:20,at:5},b:{pos:2,furthest:3,at:5}}));
  store.resetRadioProgressForTest({},false);
  store.recordRadioPosition('a',4,30,100);
  await store.flushRadioProgress();
  const saved=JSON.parse(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY));
  expect(saved.a).toEqual({pos:4,furthest:20,at:100});expect(saved.b).toEqual({pos:2,furthest:3,at:5});
 });
 test('a failed read does not let later writes overwrite stored progress',async()=>{
  await AsyncStorage.setItem(store.RADIO_PROGRESS_KEY,JSON.stringify({a:{pos:1,furthest:20,at:5}}));
  store.resetRadioProgressForTest({},false);
  const real=AsyncStorage.getItem;AsyncStorage.getItem=jest.fn(async()=>{throw new Error('io')});
  try{
   await store.loadRadioProgress();
   store.recordRadioPosition('b',2,30,100);await store.flushRadioProgress();
  }finally{AsyncStorage.getItem=real}
  expect(JSON.parse(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY))).toEqual({a:{pos:1,furthest:20,at:5}});
  await store.flushRadioProgress(); // read works again: merge, then write
  expect(JSON.parse(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY))).toEqual({a:{pos:1,furthest:20,at:5},b:{pos:2,furthest:3,at:100}});
 });
});

test('final review I1: recording caps furthest below total; only finishing marks done; relistening a done episode keeps recording',()=>{
 store.resetRadioProgressForTest();
 store.recordRadioPosition('x',9,10,1);expect(store.radioProgressState().x).toEqual({pos:9,furthest:9,at:1});
 expect(model.episodeProgress({id:'x',title:'x',sentences:Array.from({length:10},(_,i)=>({id:i,ja:'a'}))},store.radioProgressState()).state).toBe('listening');
 store.markRadioFinished('x',10,2);expect(store.radioProgressState().x).toEqual({pos:0,furthest:10,at:2});
 store.recordRadioPosition('x',4,10,3);expect(store.radioProgressState().x).toEqual({pos:4,furthest:10,at:3}); // done stays done
 expect(model.resumeIndex({id:'x',title:'x',sentences:Array.from({length:10},(_,i)=>({id:i,ja:'a'}))},store.radioProgressState())).toBe(4);
});

test('final review: back from queue or shadow returns to the player, then collapses',async()=>{
 const {BackHandler}=require('react-native');const handlers:any[]=[];
 const spy=jest.spyOn(BackHandler,'addEventListener').mockImplementation((_e:any,fn:any)=>{handlers.push(fn);return {remove:()=>{const i=handlers.indexOf(fn);if(i>=0)handlers.splice(i,1)}}});
 const ep=n2('n2-03');mockPlayer.state=playingAt(ep,1);const tree=await mount(el());
 const back=async()=>renderer.act(async()=>{handlers.at(-1)()});
 await press(byLabel(tree,'대기열 열기'));expect(byLabel(tree,'대기열 닫기')).toBeTruthy();
 await back();expect(byLabel(tree,'대기열 열기')).toBeTruthy();expect(byLabel(tree,'전체 플레이어 열기')).toBeUndefined();
 await back();expect(byLabel(tree,'전체 플레이어 열기')).toBeTruthy();
 spy.mockRestore();await renderer.act(async()=>tree.unmount());
});

test('final review: the lock-screen title follows the playing episode from the catalog (link radio too); cached lookup',async()=>{
 const set=mockPlayer.title;set.mockClear();
 const ep=n2('n2-05');mockPlayer.state=playingAt(ep,0);const tree=await mount(el());
 expect(set).toHaveBeenLastCalledWith(ep.title,ep.id);
 await renderer.act(async()=>tree.unmount());
 const {resetLinkRadio}=require('../lib/linkRadioStore'),{linkEpisodeProgram}=require('../lib/linkRadio');
 const episode={id:'link-a',program:'mine',title:'습관 이야기',titleJa:'習慣',cover:'n2-07',sourceUrl:'',sourceTitle:'',minutes:3,summary:[],words:[],createdAt:1,status:'ready',
  lines:[{id:'l1',speaker:'하루',ja:'こんにちは。',ko:'안녕하세요.',audio:'file:///docs/link-radio/link-a/l1.mp3'}]};
 resetLinkRadio({episodes:[episode]});
 const lp=linkEpisodeProgram(episode);mockPlayer.state=playingAt(lp,0);const t2=await mount(el());
 expect(set).toHaveBeenLastCalledWith('습관 이야기','link-a');
 await renderer.act(async()=>t2.unmount());resetLinkRadio({episodes:[]});
});

test('final review: LongRadioGuard saves progress at once when the app goes to the background',async()=>{
 const {AppState}=require('react-native');let onChange:any=null;
 const spy=jest.spyOn(AppState,'addEventListener').mockImplementation((_e:any,fn:any)=>{onChange=fn;return {remove:()=>{}}});
 const {LongRadioGuard}=require('../features/routine/LongRadioScreen');
 store.resetRadioProgressForTest();await AsyncStorage.removeItem(store.RADIO_PROGRESS_KEY);
 const tree=await mount(React.createElement(LongRadioGuard));
 store.recordRadioPosition('n2-01',3,30,100);
 expect(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY)).toBeNull(); // throttled
 await renderer.act(async()=>{onChange('background');await Promise.resolve()});
 expect(JSON.parse(await AsyncStorage.getItem(store.RADIO_PROGRESS_KEY))['n2-01']).toMatchObject({pos:3});
 spy.mockRestore();await renderer.act(async()=>tree.unmount());
});
