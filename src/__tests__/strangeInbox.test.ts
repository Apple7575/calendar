// BL-41: "이상해요" 바로 남기기 — 두 손가락 판정, 기기 안 목록(50개), 캡처는 고를 때만 파일(Sophie 고칠 것1·2), 보내기 버튼 없음.
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {createTwoFingerHold,HOLD_MS} from '../lib/twoFingerHold';
import {CAPTURE_OPTIONS,grabScreen,saveCapture,deleteCapture,setCaptureDeps,type CaptureDeps} from '../lib/strangeCapture';
import {addStrange,cleanNote,INBOX_LIMIT,loadInbox,markCopied,removeStrange,unsentText,type StrangeEntry} from '../lib/strangeInbox';

const mockSetString=jest.fn(async(_:string)=>true);
jest.mock('expo-clipboard',()=>({setStringAsync:(t:string)=>mockSetString(t)}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0}),SafeAreaView:require('react-native').View}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
// Lottie 그림은 BoriAnimation 자기 테스트가 있다. 여기서는 넘긴 값만 본다.
jest.mock('../features/routine/BoriAnimation',()=>({BoriAnimation:(p:any)=>require('react').createElement(require('react-native').View,{testID:'bori-anim',stillFrame:p.stillFrame,loop:p.loop,active:p.active})}));
// 복사 글 만들기(BL-31)는 자기 테스트가 있다. 여기서는 고정 글로 바꿔 무거운 부품을 부르지 않는다.
jest.mock('../lib/strangeCopy',()=>({strangeReportText:(where:string)=>`[이상해요] 2026-11-08 14:00\n누른 곳: ${where}`}));
const mockNavigate=jest.fn(),mockGoBack=jest.fn();
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({navigate:mockNavigate,goBack:mockGoBack,canGoBack:()=>true,addListener:()=>()=>{}}),useRoute:()=>({name:'StrangeList'})}));
const renderer=require('react-test-renderer');
const AsyncStorage=require('@react-native-async-storage/async-storage');

/** 파일 시스템 대신: 쓴 파일·지운 파일을 센다. */
function fakeFs(shot='QUJD'){
 const files=new Map<string,string>(),log:string[]=[];
 const deps:CaptureDeps={grab:jest.fn(async()=>shot),cacheDir:()=>'file:///cache/',makeDir:async p=>{log.push('mkdir '+p);},
  write:async(p,b)=>{files.set(p,b);log.push('write '+p);},remove:async p=>{files.delete(p);log.push('remove '+p);},exists:async p=>files.has(p)};
 return {deps,files,log};
}
const entry=(i:number,over:Partial<StrangeEntry>={}):StrangeEntry=>({id:`s-${i}`,at:1000+i,where:'twofinger',screen:'Today',note:'',report:`r${i}`,state:'local',...over});
const texts=(tree:any)=>tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' | ');
const pressText=async(tree:any,label:string)=>{const b=tree.root.findAll((n:any)=>typeof n.props.onPress==='function'&&n.findAllByType(Text).some((t:any)=>[t.props.children].flat().join('').startsWith(label)))[0];if(!b)throw Error('no button '+label);await renderer.act(async()=>{await b.props.onPress();});};

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(async()=>{await AsyncStorage.clear();mockSetString.mockClear();mockNavigate.mockClear();setCaptureDeps(null);});

describe('두 손가락 0.8초 (결정 #40)',()=>{
 const two=[{x:10,y:10},{x:60,y:10}];
 const setup=()=>{const fire=jest.fn();let t:{fn:()=>void;ms:number}|null=null;const timer={set:(fn:()=>void,ms:number)=>{t={fn,ms};return 1;},clear:()=>{t=null;}};return {fire,hold:createTwoFingerHold(fire,timer),tick:()=>{const x=t;t=null;x?.fn();},pending:()=>t};};
 it('두 손가락을 0.8초 대고 있으면 한 번 연다',()=>{
  const s=setup();s.hold.touches(two);expect(s.pending()?.ms).toBe(HOLD_MS);s.tick();expect(s.fire).toHaveBeenCalledTimes(1);
 });
 it('한 손가락을 떼거나 세 손가락이면 열지 않는다',()=>{
  const s=setup();s.hold.touches(two);s.hold.touches([two[0]]);expect(s.pending()).toBeNull();
  s.hold.touches([...two,{x:90,y:10}]);expect(s.pending()).toBeNull();expect(s.fire).not.toHaveBeenCalled();
 });
 it('12pt 넘게 움직이면(스크롤·확대) 취소한다',()=>{
  const s=setup();s.hold.touches(two);s.hold.move([{x:10,y:10},{x:60,y:30}]);expect(s.pending()).toBeNull();expect(s.fire).not.toHaveBeenCalled();
  s.hold.touches(two);s.hold.move([{x:12,y:11},{x:61,y:12}]);expect(s.pending()).not.toBeNull();
 });
 it('연 뒤 손가락을 모두 뗄 때까지 다시 열지 않는다',()=>{
  const s=setup();s.hold.touches(two);s.tick();s.hold.touches(two);expect(s.pending()).toBeNull();
  s.hold.touches([]);s.hold.touches(two);expect(s.pending()).not.toBeNull();
 });
});

describe('캡처: 고르기 전에는 파일이 없다 (Sophie 고칠 것1·2)',()=>{
 it('찍을 때 result base64로 메모리에만 받고 파일을 쓰지 않는다',async()=>{
  const f=fakeFs();setCaptureDeps(f.deps);
  expect(CAPTURE_OPTIONS.result).toBe('base64');
  expect(await grabScreen()).toBe('QUJD');
  expect(f.log).toEqual([]);
 });
 it('남길 때만 cacheDirectory/strange/에 쓰고, 지우면 없어진다',async()=>{
  const f=fakeFs();setCaptureDeps(f.deps);
  expect(await saveCapture('s-abc','QUJD')).toBe('s-abc.jpg');
  expect([...f.files.keys()]).toEqual(['file:///cache/strange/s-abc.jpg']);
  await deleteCapture('s-abc.jpg');expect(f.files.size).toBe(0);
 });
 it('이상한 이름(경로 탈출)은 쓰지도 지우지도 않는다',async()=>{
  const f=fakeFs();setCaptureDeps(f.deps);
  expect(await saveCapture('../x','QUJD')).toBeNull();await deleteCapture('../../x.jpg');
  expect(f.log.filter(l=>!l.startsWith('mkdir'))).toEqual([]);
 });
});

describe('기기 안 목록 (최근 50개)',()=>{
 it('50개를 넘으면 오래된 것과 그 캡처 파일을 지운다',async()=>{
  const f=fakeFs();setCaptureDeps(f.deps);
  await saveCapture('s-0','QUJD');
  for(let i=0;i<=INBOX_LIMIT;i++)await addStrange(entry(i,i===0?{capture:'s-0.jpg'}:{}));
  const list=await loadInbox();
  expect(list).toHaveLength(INBOX_LIMIT);expect(list[0].id).toBe(`s-${INBOX_LIMIT}`);expect(list.some(e=>e.id==='s-0')).toBe(false);
  expect(f.files.size).toBe(0);
 });
 it('지우면 캡처 파일도 지운다, 복사하면 안 보냄 → 복사함',async()=>{
  const f=fakeFs();setCaptureDeps(f.deps);
  await saveCapture('s-1','QUJD');await addStrange(entry(1,{capture:'s-1.jpg'}));await addStrange(entry(2));
  await markCopied(['s-2']);expect((await loadInbox()).find(e=>e.id==='s-2')?.state).toBe('copied');
  await removeStrange('s-1');expect(f.files.size).toBe(0);expect((await loadInbox()).map(e=>e.id)).toEqual(['s-2']);
 });
 it('메모는 300자·한 줄로, 모두 복사는 오래된 것부터',()=>{
  expect([...cleanNote('가'.repeat(350))]).toHaveLength(300);expect(cleanNote(' a\n\n b ')).toBe('a b');
  const t=unsentText([entry(2,{note:'둘'}),entry(1,{note:'하나'}),entry(0,{state:'sent'})]);
  expect(t.indexOf('메모: 하나')).toBeLessThan(t.indexOf('메모: 둘'));expect(t).not.toContain('r0');
 });
});

describe('시트 (June 그림 01, B안)',()=>{
 const {ThemeProvider}=require('../theme/ThemeContext');
 const {StrangeSheet}=require('../features/routine/StrangeSheet');
 const render=async(props:object)=>{let tree:any;const onDone=jest.fn();await renderer.act(async()=>{tree=renderer.create(React.createElement(ThemeProvider,null,React.createElement(StrangeSheet,{visible:true,where:'twofinger',screen:'DeckCards',shot:'QUJD',onClose:()=>{},onList:()=>{},onDone,...props})));});return {tree,onDone};};
 it('캡처는 꺼진 채 시작하고, 끈 채 남기면 파일이 없다. 쉬운 화면 이름이 보인다',async()=>{
  const f=fakeFs();setCaptureDeps(f.deps);
  const {tree,onDone}=await render({});
  expect(texts(tree)).toContain('단어 카드');
  expect(tree.root.findByProps({testID:'strange-shot'}).props.value).toBe(false);
  expect(tree.root.findAll((n:any)=>n.props.testID==='strange-preview')).toHaveLength(0);
  await pressText(tree,'남기기');
  expect(f.log).toEqual([]);
  const [e]=await loadInbox();expect(e.capture).toBeUndefined();expect(e.screen).toBe('DeckCards');expect(e.report).toContain('누른 곳: twofinger');
  expect(onDone).toHaveBeenCalledWith(expect.objectContaining({kind:'saved'}));
  await renderer.act(async()=>tree.unmount());
 });
 it('캡처를 켜면 미리보기와 경고가 보이고, 남길 때 파일 하나만 쓴다',async()=>{
  const f=fakeFs();setCaptureDeps(f.deps);
  const {tree}=await render({});
  await renderer.act(async()=>{tree.root.findByProps({testID:'strange-shot'}).props.onValueChange(true);});
  expect(tree.root.findAll((n:any)=>n.props.testID==='strange-preview').length).toBeGreaterThan(0);
  expect(texts(tree)).toContain('일기·금액·사진이 보이면 끄세요');
  await pressText(tree,'남기기');
  expect(f.log.filter(l=>l.startsWith('write'))).toHaveLength(1);
  const [e]=await loadInbox();expect(e.capture).toMatch(/^s-[a-z0-9-]+\.jpg$/);
  await renderer.act(async()=>tree.unmount());
 });
 it('찍을 수 없는 화면이면 스위치가 잠긴다',async()=>{
  const {tree}=await render({shot:null});
  expect(tree.root.findByProps({testID:'strange-shot'}).props.disabled).toBe(true);
  expect(texts(tree)).toContain('이 화면은 찍을 수 없어요');
  await renderer.act(async()=>tree.unmount());
 });
 it('복사만: 메모와 복사 글을 클립보드에, 목록에는 남기지 않는다',async()=>{
  const f=fakeFs();setCaptureDeps(f.deps);
  const {tree}=await render({});
  const field=tree.root.findAll((n:any)=>typeof n.props.onChangeText==='function')[0];
  await renderer.act(async()=>{field.props.onChangeText('카드가 두 번 넘어가요');});
  await pressText(tree,'복사만');
  expect(mockSetString.mock.calls[0][0]).toContain('메모: 카드가 두 번 넘어가요');
  expect(await loadInbox()).toEqual([]);expect(f.log).toEqual([]);
  await renderer.act(async()=>tree.unmount());
 });
});

describe('목록·한 건 화면 (June 그림 03·04)',()=>{
 const {ThemeProvider}=require('../theme/ThemeContext');
 const {StrangeListScreen,StrangeDetailScreen,whenLabel}=require('../features/routine/StrangeListScreen');
 const wrap=(el:React.ReactElement)=>React.createElement(ThemeProvider,null,el);
 it('비어 있으면 안내만, 있으면 상태 칩과 "모두 복사". 보내기 버튼은 없다(④ 전)',async()=>{
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(wrap(React.createElement(StrangeListScreen,{navigation:{navigate:mockNavigate},route:{name:'StrangeList'}})));});
  expect(texts(tree)).toContain('아직 남긴 이상해요가 없어요');
  await renderer.act(async()=>{await addStrange(entry(1,{note:'저장 두 번'}));await addStrange(entry(2,{state:'copied'}));});
  const t=texts(tree);
  expect(t).toContain('안 보냄 1개 모두 복사');expect(t).toContain('안 보냄');expect(t).toContain('복사함');
  expect(t).not.toMatch(/보내기(?!는)/);
  await pressText(tree,'안 보냄 1개 모두 복사');
  expect(mockSetString.mock.calls[0][0]).toContain('메모: 저장 두 번');
  expect((await loadInbox()).every(e=>e.state==='copied')).toBe(true);
  await renderer.act(async()=>tree.unmount());
 });
 it('구석 🐞 버튼은 기본 꺼짐',async()=>{
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(wrap(React.createElement(StrangeListScreen,{navigation:{navigate:mockNavigate},route:{name:'StrangeList'}})));});
  const sw=tree.root.findAll((n:any)=>n.props.accessibilityLabel==='구석 이상해요 버튼'&&'value' in n.props)[0];
  expect(sw.props.value).toBe(false);
  await renderer.act(async()=>tree.unmount());
 });
 it('한 건 화면: 다시 복사, 보내기 없음',async()=>{
  await addStrange(entry(3,{note:'타이머가 멈춰요'}));
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(wrap(React.createElement(StrangeDetailScreen,{navigation:{navigate:mockNavigate,goBack:mockGoBack},route:{name:'StrangeDetail',params:{id:'s-3'}}})));});
  expect(texts(tree)).toContain('타이머가 멈춰요');expect(texts(tree)).toContain('보내기는 준비되면 여기에 생겨요');
  await pressText(tree,'다시 복사');
  expect(mockSetString.mock.calls[0][0]).toContain('r3');
  await renderer.act(async()=>tree.unmount());
 });
 it('시각은 오늘·어제·날짜로',()=>{
  const now=new Date(2026,10,8,15,0);
  expect(whenLabel(new Date(2026,10,8,14,2).getTime(),now)).toBe('오늘 14:02');
  expect(whenLabel(new Date(2026,10,7,21,10).getTime(),now)).toBe('어제 21:10');
  expect(whenLabel(new Date(2026,10,1,9,5).getTime(),now)).toBe('11월 1일 09:05');
 });
});

describe('StrangeHost: 여는 길',()=>{
 const {ThemeProvider}=require('../theme/ThemeContext');
 const {StrangeHost}=require('../features/routine/StrangeHost');
 const {openStrange}=require('../lib/strangeHub');
 it('구석 버튼은 기본 없음, 제목 길게 누르기(openStrange)로 시트가 열리고 화면은 시트 전에 찍는다',async()=>{
  const f=fakeFs();setCaptureDeps(f.deps);
  await AsyncStorage.setItem('strange.hint.v1','seen');
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(ThemeProvider,null,React.createElement(StrangeHost,{screen:'Today',navigate:mockNavigate},React.createElement(Text,null,'앱'))));});
  expect(tree.root.findAll((n:any)=>n.props.testID==='strange-corner')).toHaveLength(0);
  await renderer.act(async()=>{openStrange('title');await new Promise(r=>setTimeout(r,5));});
  expect(f.deps.grab).toHaveBeenCalledTimes(1);
  expect(tree.root.findAll((n:any)=>n.props.testID==='strange-sheet').length).toBeGreaterThan(0);
  expect(f.log).toEqual([]);
  await renderer.act(async()=>tree.unmount());
 });
 it('BL-55: on the use gate (two fingers are its content) a two-finger hold does not open the sheet; on other screens it does',async()=>{
  jest.useFakeTimers();
  const f=fakeFs();setCaptureDeps(f.deps);
  await AsyncStorage.setItem('strange.hint.v1','seen');
  const host=(screen:string)=>React.createElement(ThemeProvider,null,React.createElement(StrangeHost,{screen,navigate:mockNavigate},React.createElement(Text,null,'앱')));
  const two={nativeEvent:{touches:[{pageX:10,pageY:10},{pageX:60,pageY:10}]}};
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(host('UseGate'));});
  const root=()=>tree.root.findByProps({testID:'strange-host'});
  await renderer.act(async()=>{root().props.onTouchStart(two);jest.advanceTimersByTime(2000);});
  expect(f.deps.grab).not.toHaveBeenCalled();
  await renderer.act(async()=>{root().props.onTouchEnd({nativeEvent:{touches:[]}});tree.update(host('Today'));});
  await renderer.act(async()=>{root().props.onTouchStart(two);jest.advanceTimersByTime(900);});
  jest.useRealTimers();
  await renderer.act(async()=>{await new Promise(r=>setTimeout(r,5));});
  expect(f.deps.grab).toHaveBeenCalledTimes(1);
  await renderer.act(async()=>tree.unmount());
 });
 it('처음 한 번 안내는 오늘 탭에서만, "알겠어요" 뒤에는 다시 안 뜬다',async()=>{
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(ThemeProvider,null,React.createElement(StrangeHost,{screen:'SettingsHub',navigate:mockNavigate},React.createElement(Text,null,'앱'))));});
  expect(tree.root.findAll((n:any)=>n.props.testID==='strange-hint')).toHaveLength(0);
  await renderer.act(async()=>{tree.update(React.createElement(ThemeProvider,null,React.createElement(StrangeHost,{screen:'Today',navigate:mockNavigate},React.createElement(Text,null,'앱'))));});
  expect(texts(tree)).toContain('두 손가락으로 길게');
  const art=tree.root.findAll((n:any)=>n.props.testID==='bori-anim')[0];
  expect(art.props.loop).toBe(true);expect(art.props.active).toBe(true);
  // MotionProvider가 없으면 움직임 줄이기(기본 true)라, 두 손가락이 닿은 순간(30f)에 멈춘 그림이다(June).
  expect(art.props.stillFrame).toBe(30);
  expect(tree.root.findAll((n:any)=>n.props.testID==='strange-hint-art'&&n.props.accessible===false).length).toBeGreaterThan(0);
  await pressText(tree,'알겠어요');
  expect(await AsyncStorage.getItem('strange.hint.v1')).toBe('seen');
  await renderer.act(async()=>tree.unmount());
 });
});

describe('쉬운 화면 이름 (June 리뷰 3)',()=>{
 it('navigation/types.ts의 모든 route에 이름이 있다(새 화면을 만들면 screenNames.ts에도 더한다)',()=>{
  const fs=require('fs'),path=require('path');
  const types=fs.readFileSync(path.join(__dirname,'..','navigation','types.ts'),'utf8');
  const routes=[...new Set([...types.matchAll(/^\s*([A-Z][A-Za-z]*)\??:/gm)].map((m:RegExpMatchArray)=>m[1]))] as string[];
  const {screenLabel}=require('../lib/screenNames');
  expect(routes.length).toBeGreaterThan(50);
  expect(routes.filter(r=>screenLabel(r)===r)).toEqual([]);
 });
});

// BL-108 (June 가로+키보드): 키보드가 칸을 줄이면 시트도 같이 줄어야 위쪽이 밀리지 않는다.
it('the strange sheet shrinks with the keyboard-avoiding area', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../features/routine/StrangeSheet.tsx'), 'utf8');
  expect(src).toMatch(/testID="strange-sheet"[^\n]*flexShrink:1,minHeight:0/);
  expect(src).toMatch(/testID="strange-scroll" style=\{\{flexShrink:1\}\}/);
});
