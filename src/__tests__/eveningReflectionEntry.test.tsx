import React from 'react';
import {GuidedRoutineScreen} from '../features/routine/GuidedRoutineScreen';
import {GoalHomeScreen} from '../features/routine/GoalHomeScreen';
import {emptyData,getDay} from '../lib/routineModel';
const renderer=require('react-test-renderer');
const mockNav={navigate:jest.fn(),replace:jest.fn(),popTo:jest.fn(),goBack:jest.fn()},mockUpdate=jest.fn(async()=>{}),mockUpdateNow=jest.fn(async()=>{});
let mockWidth=390,mockValue:any,tree:any;
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('react-native',()=>({Platform:{OS:'ios'},View:'View',Text:'Text',Pressable:'Pressable',ScrollView:'ScrollView',Alert:{alert:jest.fn()},useWindowDimensions:()=>({width:mockWidth,height:mockWidth===390?844:390,fontScale:1})}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true,useNavigation:()=>mockNav}));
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
jest.mock('../lib/screenTime',()=>({runScreenTimeAction:jest.fn(),syncRoutineRewards:jest.fn()}));
jest.mock('../features/routine/useStudyFeedback',()=>({useStudyFeedback:()=>{}}));
jest.mock('../features/routine/Celebration',()=>({celebrate:()=>{}}));
jest.mock('../features/routine/CelebrationHero',()=>({CelebrationHero:()=>null}));
jest.mock('../features/routine/CelebrationSurface',()=>({CelebrationSurface:({children,footer}:any)=>require('react').createElement('View',null,children,footer)}));
jest.mock('../features/routine/TimerFace',()=>({TimerFace:({children}:any)=>children}));
jest.mock('../features/routine/StepHowToSheet',()=>({StepHowToSheet:()=>null}));
jest.mock('../features/routine/GoalForm',()=>({GoalForm:()=>null}));
jest.mock('../features/routine/GoalHalfwayCard',()=>({GoalHalfwayCard:()=>null}));
jest.mock('../features/routine/experience',()=>({Segments:()=>null,MenuRow:({title,onPress}:any)=>require('react').createElement('Text',{label:title,onPress},title)}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),box=({children}:any)=>R.createElement('View',null,children),button=({label,onPress,disabled}:any)=>R.createElement('Text',{label,onPress,disabled},label);
 return {Action:button,Link:button,IconAction:button,Copy:box,CardView:box,Notice:box,Progress:()=>null,CharacterPeek:()=>null,Icon:()=>null,LoadingState:()=>null,EmptyState:()=>null,Page:({children,footer,right}:any)=>R.createElement('View',null,right,children,footer),u:{between:{}}};
});
beforeEach(()=>{
 jest.clearAllMocks();mockWidth=390;tree=null;
 const data={...emptyData(),eveningSteps:[{id:'review',title:'하루 정리',minimum:true,minutes:5}]};
 mockValue={data,dayKey:'2026-11-12',ready:true,native:null,readSaved:()=>mockValue.data,refreshNative:async()=>{},update:mockUpdate,updateNow:mockUpdateNow};
});
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=null});
const links=(tree:any,label:string)=>tree.root.findAll((n:any)=>n.type==='Text'&&n.props.label===label&&typeof n.props.onPress==='function');
test('goals retain weekly review and no longer contain the night reflection destination',async()=>{
 await renderer.act(async()=>{tree=renderer.create(<GoalHomeScreen/>)});
 expect(links(tree,'밤 1분 돌아보기')).toHaveLength(0);expect(links(tree,'주간 점검')).toHaveLength(1);
 await renderer.act(async()=>links(tree,'주간 점검')[0].props.onPress());expect(mockNav.navigate).toHaveBeenCalledWith('WeekCheck');
});
test.each([{width:390,state:'intro'},{width:844,state:'intro'},{width:390,state:'review'},{width:844,state:'review'},{width:390,state:'complete'},{width:844,state:'complete'}])('evening $state at $width opens the existing reflection without checking a routine or saving another promise',async({width,state})=>{
 mockWidth=width;
 const day={...getDay(mockValue.data,mockValue.dayKey),guidedLevels:{evening:'full'},evening:[state==='complete'],...(state==='review'?{guidedTimer:{slot:'evening',stepId:'review',running:false,endsAt:Date.now()+300000,remaining:300}}:{})};
 mockValue.data={...mockValue.data,days:{[mockValue.dayKey]:day}};
 const before=JSON.stringify(mockValue.data);
 await renderer.act(async()=>{tree=renderer.create(<GuidedRoutineScreen route={{params:{slot:'evening'}} as any} navigation={mockNav as any}/>)});
 expect(links(tree,'하루 마무리')).toHaveLength(1);
 if(state==='review'){
  expect(links(tree,'사진·목소리로 오늘 남기기')).toHaveLength(1);
  await renderer.act(async()=>links(tree,'사진·목소리로 오늘 남기기')[0].props.onPress());
  expect(mockNav.navigate).toHaveBeenCalledWith('DiaryEdit',expect.objectContaining({date:expect.any(String)}));
 }
 await renderer.act(async()=>links(tree,'하루 마무리')[0].props.onPress());
 expect(mockNav.navigate).toHaveBeenCalledWith('NightReflection');expect(mockUpdate).not.toHaveBeenCalled();expect(mockUpdateNow).not.toHaveBeenCalled();expect(JSON.stringify(mockValue.data)).toBe(before);
});
test('morning does not gain an unrelated night entry',async()=>{
 await renderer.act(async()=>{tree=renderer.create(<GuidedRoutineScreen route={{params:{slot:'morning'}} as any} navigation={mockNav as any}/>)});
 expect(links(tree,'하루 마무리')).toHaveLength(0);
});
