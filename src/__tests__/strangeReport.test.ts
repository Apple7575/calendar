// BL-31: 어디서든 "이상해요" — 지금 상황을 한 번에 복사. 발자국 20개, 담는 칸, 담지 않는 것(버튼 글자·숫자·사용자 글).
import React from 'react';
import {Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {cleanTrailName,noteScreen,noteTap,recentTrail,resetTrail,tapName,TRAIL_LIMIT} from '../lib/trail';
import {buildStrangeReport,recentStrangeErrors,setStrangeErrorSource,whereLabel,type StrangeReportInput} from '../lib/strangeReport';
import type {SelfCheckResult} from '../lib/selfCheck';

const mockSetString=jest.fn(async(_:string)=>true);
jest.mock('expo-clipboard',()=>({setStringAsync:(t:string)=>mockSetString(t)}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0}),SafeAreaView:require('react-native').View}));
// 부품 점검과 기록 상태는 각자 테스트가 있다. 여기서는 Provider 바깥(칸막이 밖)처럼 useRoutine이 던지는 경우를 쓴다.
jest.mock('../lib/selfCheckProbe',()=>({collectSelfCheckProbe:(i:any)=>({platform:'ios',expoGo:false,installedBuild:'55',checklistBuild:i.checklistBuild,
 speech:{present:true,missing:[]},screenTime:{present:true,authorized:true},lottie:true,records:{ready:i.ready,error:i.error}})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>{throw new Error('RoutineProvider is required');}}));
const renderer=require('react-test-renderer');

const T0=new Date(2026,10,8,14,0,0).getTime();

test('BL-134 tab timing is included in the same report used by copy and the saved sheet',()=>{
 const {beginTabMeasurement,finishTabMeasurement,pendingTabMeasurement}=require('../lib/tabPerformance');
 const {strangeReportText}=require('../lib/strangeCopy');
 beginTabMeasurement('Today','Study');
 finishTabMeasurement('Study',pendingTabMeasurement('Study'));
 const text=strangeReportText('settings',null);
 expect(text).toMatch(/Today→Study: \d+ms/);
 expect(text).toContain('네이티브 표시 보장 아님');
});
const selfCheck:SelfCheckResult[]=[{id:'build',title:'설치된 빌드 번호',state:'ok',detail:'빌드 55'}];
const base=(over:Partial<StrangeReportInput>={}):StrangeReportInput=>({now:new Date(T0),where:'settings',installedBuild:'55',checklistBuild:55,platform:'ios',osVersion:'26.1',
 screen:'SettingsHub',trail:[],selfCheck,errors:[],...over});

beforeAll(()=>warmRender(()=>React.createElement(View,null,React.createElement(Text,null,'warm'))),WARM_TIMEOUT);
beforeEach(()=>{resetTrail();setStrangeErrorSource(null);mockSetString.mockClear();});

describe('trail: 최근 이동·버튼 발자국',()=>{
 it('최근 20개만 남기고 오래된 것부터 버린다',()=>{
  for(let i=0;i<25;i++)noteTap('Action',T0+i);
  const t=recentTrail();
  expect(t).toHaveLength(TRAIL_LIMIT);
  expect(t[0].at).toBe(T0+5);
  expect(t[TRAIL_LIMIT-1].at).toBe(T0+24);
 });
 it('같은 화면이 이어지면 한 번만 적고, 버튼에는 그때 화면을 붙인다',()=>{
  noteScreen('Today',T0);noteScreen('Today',T0+1);noteTap(tapName('Action','play'),T0+2);noteScreen('FocusTimer',T0+3);
  expect(recentTrail().map(e=>`${e.kind}:${e.name}@${e.screen??''}`)).toEqual(['screen:Today@','tap:Action·play@Today','screen:FocusTimer@']);
 });
 it('이름의 숫자는 #로 바꾸고, 글자·기호를 줄이고 24자로 자른다',()=>{
  expect(cleanTrailName('Deck123')).toBe('Deck###');
  expect(cleanTrailName('₩50,000 <b>x</b>')).toBe('##### bxb');
  expect(cleanTrailName('A'.repeat(40))).toHaveLength(24);
  expect(cleanTrailName('')).toBe('?');
 });
 it('tapName: 고정 이름(trail) > 아이콘 > 종류',()=>{
  expect(tapName('Action','copy-outline','닫기')).toBe('Action·닫기');
  expect(tapName('Action','copy-outline')).toBe('Action·copy-outline');
  expect(tapName('Choice')).toBe('Choice');
 });
});

describe('buildStrangeReport: 복사 글',()=>{
 it('빌드·누른 곳·지금 화면·발자국·자동 확인·최근 오류를 담는다',()=>{
  const text=buildStrangeReport(base({now:new Date(T0+120000),where:'focus.menu',screen:'FocusTimer',
   trail:[{at:T0,kind:'screen',name:'FocusTimer'},{at:T0+61000,kind:'tap',name:'IconAction·ellipsis-horizontal',screen:'FocusTimer'}],
   errors:[{area:'tab.today',kind:'render',at:T0+5000}]}));
  expect(text).toContain('[이상해요] 2026-11-08 14:02');
  expect(text).toContain('빌드: 55 (앱 안 확인표 55) · ios 26.1');
  expect(text).toContain('누른 곳: 큰 타이머 ⋯ 메뉴');
  expect(text).toContain('지금 화면: FocusTimer');
  expect(text).toContain('−2분 0초 화면 FocusTimer');
  expect(text).toContain('−59초 버튼 IconAction·ellipsis-horizontal @FocusTimer');
  expect(text).toContain('자동 확인: 됨 1 · 안 됨 0');
  expect(text).toContain('−1분 55초 tab.today (render)');
  // 절대 시각은 맨 윗줄 하나만(Sophie ①): 시각+화면 묶음이 생활 패턴으로 남지 않게
  expect(text.match(/[0-9]{1,2}:[0-9]{2}/g)).toEqual(['14:02']);
 });
 it('비어 있어도 줄이 빠지지 않는다',()=>{
  const text=buildStrangeReport(base({installedBuild:null,screen:null,osVersion:null}));
  expect(text).toContain('빌드: 알 수 없음');
  expect(text).toContain('지금 화면: 알 수 없음');
  expect(text).toContain('(없음)');
  expect(text).toContain('최근 칸막이 오류: 없음');
 });
 it('칸막이 칸 이름을 누른 곳으로 보여 준다',()=>{
  expect(whereLabel('rest.tab.today')).toBe('잠시 쉬어요 칸(tab.today)');
  expect(whereLabel('settings')).toBe('설정');
 });
 it('자동 확인 줄은 80자로 자른다',()=>{
  const long='x'.repeat(300);
  const text=buildStrangeReport(base({selfCheck:[{id:'speech',title:'음성 인식 모듈',state:'fail',detail:`모듈은 있지만 앱이 부르는 함수가 없어요: ${long}`}]}));
  expect(text.split('\n').every(l=>[...l].length<=80||l.startsWith('[이상해요]'))).toBe(true);
 });
 it('기록 불러오기 오류 문구(금액·날짜가 섞일 수 있음)는 담지 않고 종류만 남긴다 (Sophie ③)',()=>{
  const text=buildStrangeReport(base({selfCheck:[{id:'records',title:'저장된 기록 불러오기',state:'fail',detail:'불러오지 못했어요: 2026-11-07 지출 32,000 줄이 깨졌어요'}]}));
  expect(text).toContain('✗ 저장된 기록 불러오기 — 불러오지 못했어요. (오류 문구는 담지 않아요)');
  expect(text).not.toMatch(/32,000|지출|2026-11-07/);
 });
});

describe('recentStrangeErrors: 오류 공급자',()=>{
 it('칸 이름·종류·시각만, 최근 3개만 받는다(메시지 원문은 버린다)',()=>{
  setStrangeErrorSource(()=>[1,2,3,4].map(i=>({area:`a${i}`,kind:'render',at:T0+i,message:'일기 원문'} as any)));
  const e=recentStrangeErrors();
  expect(e.map(x=>x.area)).toEqual(['a2','a3','a4']);
  expect(JSON.stringify(e)).not.toContain('일기');
 });
 it('공급자가 던져도 빈 목록',()=>{
  setStrangeErrorSource(()=>{throw Error('boom');});
  expect(recentStrangeErrors()).toEqual([]);
 });
});

describe('공통 버튼과 "이상해요" 줄 (담지 않는 것)',()=>{
 const {ThemeProvider}=require('../theme/ThemeContext');
 const {Action,Link}=require('../features/routine/ui');
 const {StrangeReportRow}=require('../features/routine/StrangeReport');
 const wrap=(el:React.ReactElement)=>React.createElement(ThemeProvider,null,el);
 const press=async(tree:any,label:string)=>{const b=tree.root.findAll((n:any)=>n.props.accessibilityRole==='button'&&typeof n.props.onPress==='function'&&(n.props.accessibilityLabel===label||n.findAllByType(Text).some((t:any)=>[t.props.children].flat().join('')===label)))[0];await renderer.act(async()=>{b.props.onPress();});};

 it('버튼 글자에 든 사용자 글·금액은 발자국과 복사 글에 들어가지 않는다',async()=>{
  noteScreen('MoneyWallet');
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(wrap(React.createElement(View,null,
   React.createElement(Action,{label:'엄마 생일 일기 · 50,000원',accessibilityLabel:'secret-action',icon:'wallet-outline',onPress:()=>{}}),
   React.createElement(Link,{label:'닫기',onPress:()=>{}}),
   React.createElement(StrangeReportRow,{where:'settings'}))));});
  await press(tree,'secret-action');
  await press(tree,'닫기');
  await press(tree,'이상해요 · 지금 상황 복사');
  expect(mockSetString).toHaveBeenCalledTimes(1);
  const text=mockSetString.mock.calls[0][0] as string;
  expect(text).toContain('[이상해요]');
  expect(text).toContain('누른 곳: 설정');
  expect(text).toContain('버튼 Action·wallet-outline @MoneyWallet');
  expect(text).toContain('버튼 Link·닫기 @MoneyWallet');
  expect(text).not.toMatch(/엄마|생일|50,000|50#000/);
  const t=tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' ');
  expect(t).toContain('지금 상황을 복사했어요');
  await renderer.act(async()=>tree.unmount());
 });
 it('복사가 실패하면 다시 누르라고 알린다',async()=>{
  mockSetString.mockRejectedValueOnce(Error('no clipboard'));
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(wrap(React.createElement(StrangeReportRow,{where:'settings'})));});
  await press(tree,'이상해요 · 지금 상황 복사');
  const t=tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' ');
  expect(t).toContain('복사하지 못했어요');
  await renderer.act(async()=>tree.unmount());
 });
});

describe('큰 타이머 ⋯ 메뉴의 "이상해요" 줄 (Felix #33 B 메뉴)',()=>{
 const {FocusMenu}=require('../features/routine/FocusMenu');
 const colors={text:'#000',muted:'#666',accent:'#0a0',onAccent:'#fff',panel:'#fff',cell:'#eee',line:'#ccc'};
 it('메뉴를 닫지 않고 복사하고, 과목 글자·기록 줄은 담지 않는다',async()=>{
  noteScreen('FocusTimer');
  const close=jest.fn();
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(FocusMenu,{open:true,close,colors,inverted:false,landscape:false,subject:'전기 실기 12회차',onAdjust:()=>{},onLeaveNote:()=>{}}));});
  const row=tree.root.findAll((n:any)=>n.props.testID==='focus-menu-strange'&&n.props.accessibilityRole==='button'&&typeof n.props.onPress==='function')[0];
  await renderer.act(async()=>{row.props.onPress();});
  expect(close).not.toHaveBeenCalled();
  const text=mockSetString.mock.calls[0][0] as string;
  expect(text).toContain('누른 곳: 큰 타이머 ⋯ 메뉴');
  expect(text).not.toContain('FocusMenu·bug-outline');// BL-118: 복사를 시작한 버튼 자신(−0초)은 뺀다
  expect(text).not.toMatch(/전기|실기|12회차/);
  expect(text).not.toContain('저장된 기록 불러오기');
  const t=tree.root.findAllByType(Text).map((n:any)=>[n.props.children].flat().join('')).join(' ');
  expect(t).toContain('지금 상황을 복사했어요');
  await renderer.act(async()=>tree.unmount());
 });
});

describe('trail prop에는 문자열 상수만 (Sophie 권장)',()=>{
 // trail 이름은 cleanTrailName이 글자를 남기므로, trail={deck.name}처럼 사용자 글을 넘기면 복사 글에 그대로 들어간다. 코드에서 막는다.
 it('src 안 모든 trail= 은 "..." 또는 \'...\' 상수다',()=>{
  const fs=require('fs'),path=require('path');
  const bad:string[]=[];
  const walk=(dir:string)=>{for(const name of fs.readdirSync(dir)){const p=path.join(dir,name);if(fs.statSync(p).isDirectory()){if(name!=='__tests__')walk(p);}else if(/\.tsx$/.test(name)){
   const text=fs.readFileSync(p,'utf8');for(const m of text.matchAll(/\btrail=(\S{0,40})/g)){if(!/^(["'])[^"'{}$]*\1/.test(m[1])&&!/^\{(["'])[^"'{}$]*\1\}/.test(m[1]))bad.push(`${path.relative(process.cwd(),p)}: trail=${m[1]}`);}
  }}};
  walk(path.join(__dirname,'..'));
  expect(bad).toEqual([]);
 });
});

describe('"잠시 쉬어요" 화면의 이상해요 (BL-25 뒤)',()=>{
 it('멈춘 칸 이름을 누른 곳으로, 최근 칸막이 오류는 칸 이름·종류만 담는다',async()=>{
  jest.doMock('@react-navigation/native',()=>({useNavigation:()=>({navigate:()=>{}})}));
  const {noteFeatureError,resetFeatureErrorsForTest}=require('../lib/featureErrors');
  resetFeatureErrorsForTest();
  const warn=jest.spyOn(console,'warn').mockImplementation(()=>{});
  noteFeatureError('tab.today',new Error('일기 원문 50,000원'),'render');
  warn.mockRestore();
  const {ThemeProvider}=require('../theme/ThemeContext');
  const {FeatureRest}=require('../features/routine/FeatureRest');
  let tree:any;
  await renderer.act(async()=>{tree=renderer.create(React.createElement(ThemeProvider,null,React.createElement(FeatureRest,{retry:()=>{},area:'tab.today'})));});
  const link=tree.root.findAll((n:any)=>n.props.accessibilityRole==='button'&&typeof n.props.onPress==='function'&&n.findAllByType(Text).some((t:any)=>[t.props.children].flat().join('')==='이상해요 · 상황 복사'))[0];
  await renderer.act(async()=>{link.props.onPress();});
  const text=mockSetString.mock.calls[0][0] as string;
  expect(text).toContain('누른 곳: 잠시 쉬어요 칸(tab.today)');
  expect(text).toMatch(/최근 칸막이 오류 1개:\n  −\d+초 tab\.today \(render\)/);
  expect(text).not.toMatch(/일기|50,000/);
  expect(text).not.toContain('저장된 기록 불러오기');
  await renderer.act(async()=>tree.unmount());
 });
});

describe('BL-118: 보고서 형식',()=>{
 it('끝의 "무엇이 이상했나요" 줄이 없다',()=>{
  expect(buildStrangeReport(base())).not.toContain('무엇이 이상했나요');
 });
 it('복사를 시작한 버튼(1초 안 마지막 버튼)은 빼고, 그 앞 발자국은 남긴다',()=>{
  const now=T0+120000;
  const text=buildStrangeReport(base({now:new Date(now),trail:[{at:now-30000,kind:'tap',name:'Action·strange-leave'},{at:now-5,kind:'tap',name:'Link·strange-copy'}]}));
  expect(text).toContain('최근 이동·버튼 1개');
  expect(text).toContain('−30초 버튼 Action·strange-leave');
  expect(text).not.toContain('−0초');
 });
 it('화면 방향·키보드·소리 줄은 고정 낱말만 담는다',()=>{
  expect(buildStrangeReport(base({device:{orientation:'가로',keyboard:true,sound:'집중 소리 재생 중'}}))).toContain('화면: 가로 · 키보드 열림 · 소리 집중 소리 재생 중');
  expect(buildStrangeReport(base({device:{orientation:'세로',keyboard:false,sound:'없음'}}))).toContain('화면: 세로 · 키보드 닫힘 · 소리 없음');
  expect(buildStrangeReport(base())).not.toContain('키보드');
 });
});
