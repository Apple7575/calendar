import React from 'react';
import {GuidedRoutineScreen} from '../features/routine/GuidedRoutineScreen';
import {RoutineScreenTimeScreen} from '../features/routine/RoutineScreenTimeScreen';
import {emptyData,getDay} from '../lib/routineModel';
const renderer=require('react-test-renderer');
const mockNav={navigate:jest.fn(),replace:jest.fn(),popTo:jest.fn(),goBack:jest.fn(),isFocused:()=>true},mockUpdate=jest.fn(async()=>{}),mockUpdateNow=jest.fn(async()=>{});
const mockStart=jest.fn(),mockEnd=jest.fn(async()=>{}),mockPick=jest.fn(async()=>{});
let mockValue:any,tree:any,mockFocused=true;
jest.mock('../features/routine/InfoTip',()=>({InfoTip:()=>null}));
jest.mock('react-native',()=>({Platform:{OS:'ios'},View:'View',Text:'Text',Pressable:'Pressable',ScrollView:'ScrollView',Alert:{alert:jest.fn()},useWindowDimensions:()=>({width:390,height:844,fontScale:1})}));
jest.mock('expo-notifications',()=>({requestPermissionsAsync:jest.fn(async()=>({granted:true}))}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockFocused,useNavigation:()=>mockNav}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockValue}));
jest.mock('../theme/ThemeContext',()=>({ThemeOverride:({children}:any)=>children,useTheme:()=>({colors:new Proxy({},{get:()=>'#111'})})}));
jest.mock('../features/routine/useTimerScreenHold',()=>({useTimerScreenHold:()=>({leave:(fn:any)=>fn(),rotate:()=>{}})}));
jest.mock('../features/routine/ExperienceModal',()=>({ExperienceModal:({visible,children}:any)=>visible?children:null}));
jest.mock('../features/routine/animalScene',()=>({routineAnimalAction:()=> 'A01'}));
jest.mock('../features/routine/animalCast',()=>({sceneFriend:()=> 'C05',resolveFriend:()=> 'C05'}));
jest.mock('../features/routine/useAlbumScene',()=>({useAlbumScene:()=>{}}));
jest.mock('../lib/friendAlbum',()=>({recordAlbumScene:(data:any)=>data}));
jest.mock('../lib/haptics',()=>({tapSuccess:()=>{}}));
jest.mock('../lib/screenTime',()=>({runScreenTimeAction:jest.fn(),syncRoutineRewards:jest.fn(),startWashWindow:(...a:any[])=>mockStart(...a),endWashWindow:()=>mockEnd(),selectWashApps:()=>mockPick()}));
jest.mock('../features/routine/useStudyFeedback',()=>({useStudyFeedback:()=>{}}));
jest.mock('../features/routine/Celebration',()=>({celebrate:()=>{}}));
jest.mock('../features/routine/CelebrationHero',()=>({CelebrationHero:()=>null}));
jest.mock('../features/routine/CelebrationSurface',()=>({CelebrationSurface:({children,footer}:any)=>require('react').createElement('View',null,children,footer)}));
jest.mock('../features/routine/TimerFace',()=>({TimerFace:({children}:any)=>children}));
jest.mock('../features/routine/StepHowToSheet',()=>({StepHowToSheet:()=>null}));
jest.mock('../features/routine/experience',()=>({Segments:()=>null}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),box=({children}:any)=>R.createElement('View',null,children),button=({label,onPress,disabled}:any)=>R.createElement('Text',{label,onPress,disabled},label);
 return {Action:button,Link:button,IconAction:button,Copy:box,CardView:box,Notice:box,Progress:()=>null,CharacterPeek:()=>null,Mascot:()=>null,Icon:()=>null,Page:({children,footer,right}:any)=>R.createElement('View',null,right,children,footer),u:{between:{},row:{}}};
});
const DAY='2026-11-19';
const steps=(washMinutes=15):any[]=>[{id:'review',title:'하루 정리',minimum:true,minutes:5},{id:'wash-night',title:'씻기·양치',minimum:true,minutes:washMinutes},{id:'wind-down',title:'화면 없이 쉬기',minimum:true,minutes:20}];
function setDay({evening=[true,false,false],timer,washMinutes=15}:{evening?:boolean[];timer?:any;washMinutes?:number}){
 const data={...emptyData(),eveningSteps:steps(washMinutes)};
 const day={...getDay(data,DAY),guidedLevels:{evening:'full'},evening,...(timer?{guidedTimer:timer}:{})};
 mockValue={data:{...data,days:{[DAY]:day}},dayKey:DAY,ready:true,native:null,readSaved:()=>mockValue.data,refreshNative:async()=>{},update:mockUpdate,updateNow:mockUpdateNow};
}
const washTimer=(running=true,seconds=900)=>({slot:'evening',stepId:'wash-night',running,endsAt:Date.now()+seconds*1000,remaining:seconds});
const screen=()=><GuidedRoutineScreen route={{params:{slot:'evening'}} as any} navigation={mockNav as any}/>;
const text=()=>JSON.stringify(tree.toJSON());
const links=(label:string)=>tree.root.findAll((n:any)=>n.type==='Text'&&n.props.label===label&&typeof n.props.onPress==='function');
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>{jest.clearAllMocks();tree=null;mockFocused=true;mockStart.mockResolvedValue({ok:true,until:Date.now()+15*60000});});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null});

test('starting the wash step timer opens the allowed apps for its minutes and says nothing is taken',async()=>{
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 expect(mockStart).toHaveBeenCalledTimes(1);expect(mockStart).toHaveBeenCalledWith(15);
 expect(text()).toContain('유튜브가 15분 열려 있어요 · 시간은 차감되지 않아요');
});
test('a longer wash step asks for at most 20 minutes',async()=>{
 setDay({timer:washTimer(true,30*60),washMinutes:30});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 expect(mockStart).toHaveBeenCalledWith(20);
});
test('finishing the wash step shields again; the next step opens nothing',async()=>{
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 setDay({evening:[true,true,false],timer:{slot:'evening',stepId:'wind-down',running:true,endsAt:Date.now()+1200000,remaining:1200}});
 await renderer.act(async()=>{tree.update(screen())});
 expect(mockEnd).toHaveBeenCalledTimes(1);expect(mockStart).toHaveBeenCalledTimes(1);
 expect(text()).not.toContain('유튜브');
});
test('going back to the wash step asks again and does not show the old open line',async()=>{
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 setDay({evening:[true,true,false],timer:{slot:'evening',stepId:'wind-down',running:true,endsAt:Date.now()+1200000,remaining:1200}});
 await renderer.act(async()=>{tree.update(screen())});
 mockStart.mockResolvedValue({ok:false,reason:'used'});
 setDay({timer:{...washTimer(),endsAt:Date.now()+899000}});
 await renderer.act(async()=>{tree.update(screen())});
 expect(mockStart).toHaveBeenCalledTimes(2);
 expect(text()).toContain('오늘 이미 썼어요');expect(text()).not.toContain('열려 있어요');
});
test('closing the screen during the wash step shields again',async()=>{
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 await renderer.act(async()=>tree.unmount());tree=null;
 expect(mockEnd).toHaveBeenCalledTimes(1);
});
test('a refused window is not ended later and shows why',async()=>{
 mockStart.mockResolvedValue({ok:false,reason:'used'});
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 expect(text()).toContain('오늘 이미 썼어요');
 await renderer.act(async()=>tree.unmount());tree=null;
 expect(mockEnd).not.toHaveBeenCalled();
});
test('study wins: the focus refusal is shown',async()=>{
 mockStart.mockResolvedValue({ok:false,reason:'focus'});
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 expect(text()).toContain('공부 중이에요');
});
test('without an allow list it points to the picker',async()=>{
 mockStart.mockResolvedValue({ok:false,reason:'notConfigured'});
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 expect(text()).toContain('허용할 앱을 먼저 골라 주세요');
 await renderer.act(async()=>links('허용할 앱 고르기')[0].props.onPress());
 expect(mockNav.navigate).toHaveBeenCalledWith('RoutineScreenTime');
});
test('returning from the picker retries the current wash timer after a missing allow list',async()=>{
 mockStart.mockResolvedValueOnce({ok:false,reason:'notConfigured'});
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 mockFocused=false;
 await renderer.act(async()=>{tree.update(screen())});
 expect(mockStart).toHaveBeenCalledTimes(1);
 mockFocused=true;
 await renderer.act(async()=>{tree.update(screen())});
 expect(mockStart).toHaveBeenCalledTimes(2);
 expect(text()).toContain('15'+String.fromCharCode(48516));
});
test('web or an old build: a quiet hint, nothing thrown',async()=>{
 mockStart.mockResolvedValue({ok:false,reason:'unsupported'});
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 expect(text()).toContain('새 아이폰 빌드에서');
});
test('nothing opens before the timer runs, while paused from the start, or on another step',async()=>{
 setDay({timer:washTimer(false)});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 setDay({evening:[false,false,false],timer:{slot:'evening',stepId:'review',running:true,endsAt:Date.now()+300000,remaining:300}});
 await renderer.act(async()=>{tree.update(screen())});
 expect(mockStart).not.toHaveBeenCalled();
});
test('a step that ends before the phone answers is shielded again at once',async()=>{
 let answer:(v:any)=>void=()=>{};
 mockStart.mockImplementation(()=>new Promise(r=>{answer=r}));
 setDay({timer:washTimer()});
 await renderer.act(async()=>{tree=renderer.create(screen())});
 await renderer.act(async()=>tree.unmount());tree=null;
 expect(mockEnd).not.toHaveBeenCalled();
 await renderer.act(async()=>{answer({ok:true,until:Date.now()+900000})});
 expect(mockEnd).toHaveBeenCalledTimes(1);
});

describe('settings',()=>{
 const native=(extra:any)=>({supported:true,authorized:true,enabled:true,rewardMode:true,selectedApps:3,selectedCategories:0,selectedWebsites:0,policyVersion:2,...extra});
 test('the allow-list picker opens while the limit is on and shows the count',async()=>{
  mockValue={native:native({supportsWashWindow:true,washAllowApps:1,washAllowWebsites:1}),refreshNative:jest.fn(async()=>{})};
  await renderer.act(async()=>{tree=renderer.create(<RoutineScreenTimeScreen navigation={mockNav as any} route={{} as any}/>)});
  const pick=links('씻을 때 허용할 앱 고르기 · 현재 2개');
  expect(pick).toHaveLength(1);expect(pick[0].props.disabled).toBe(false);
  await renderer.act(async()=>pick[0].props.onPress());
  expect(mockPick).toHaveBeenCalledTimes(1);expect(mockValue.refreshNative).toHaveBeenCalled();
 });
 test('an older build does not offer it',async()=>{
  mockValue={native:native({}),refreshNative:jest.fn(async()=>{})};
  await renderer.act(async()=>{tree=renderer.create(<RoutineScreenTimeScreen navigation={mockNav as any} route={{} as any}/>)});
  expect(text()).not.toContain('씻을 때 허용할 앱');
 });
});
