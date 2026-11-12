import React from 'react';
import {ScrollView,Text,View} from 'react-native';
import {warmRender,WARM_TIMEOUT} from './warmRender';
import {EarnedRewardScreen} from '../features/routine/EarnedRewardScreen';

const mockUpdate=jest.fn(async()=>{});
jest.mock('../features/routine/InfoTip',()=>({InfoTip:(p:any)=>require('react').createElement('InfoTip',p)}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({data:{},dayKey:'2026-11-12',native:{},update:mockUpdate})}));
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true}));
jest.mock('../features/routine/ExperienceFeedbackProvider',()=>({useExperienceBlock:()=>{}}));
jest.mock('react-native-safe-area-context',()=>({SafeAreaView:require('react-native').View}));
jest.mock('expo-status-bar',()=>({StatusBar:()=>null}));
jest.mock('expo-crypto',()=>({randomUUID:()=> 'fixture-id'}));
jest.mock('../lib/routineModel',()=>({getDay:()=>({paid:{morning:1}}),routineDay:()=> '2026-11-12'}));
jest.mock('../lib/celebrationTriggers',()=>({dailyPick:(items:any[])=>items[0]}));
jest.mock('../lib/haptics',()=>({tapSuccess:()=>{}}));
jest.mock('../lib/timeWallet',()=>({timeWallet:()=>({available:10,reason:'확인된 시간'})}));
jest.mock('../lib/focusPenalty',()=>({focusQuitPenalty:()=>null,penaltyLabel:()=>''}));
jest.mock('../features/routine/ui',()=>{
 const R=require('react'),N=require('react-native');
 return {Action:({label,onPress,disabled}:any)=>R.createElement(N.Pressable,{accessibilityLabel:label,onPress,disabled},R.createElement(N.Text,null,label)),Mascot:()=>null,Icon:()=>null,PageScroll:R.createContext(null)};
});
jest.mock('../theme/ThemeContext',()=>({FocusThemeProvider:({children}:any)=>children}));
jest.mock('../features/routine/AnimalSharedScene',()=>({AnimalSharedLayer:()=>null}));
jest.mock('../features/routine/useStudyFeedback',()=>({useStudyFeedback:()=>{}}));
jest.mock('../features/routine/motion',()=>({CountUp:({value}:any)=>require('react').createElement(require('react-native').Text,null,value),useReducedMotion:()=>false}));
jest.mock('../features/routine/MetricParts',()=>({WeekDots:()=>null}));
jest.mock('../features/routine/StreakDetailScreen',()=>({streakSummary:()=>({streak:{current:1},week:[]})}));
jest.mock('../features/routine/StudyRecapButton',()=>({StudyRecapButton:()=>null}));
jest.mock('../features/routine/useAlbumScene',()=>({useAlbumScene:()=>{}}));
jest.mock('../lib/rewardMoments',()=>({markRewardShown:()=>{}}));

const renderer=require('react-test-renderer');
beforeAll(()=>warmRender(()=>React.createElement(Text,null,'warm')),WARM_TIMEOUT);

test('next replaces the earned stage with the choice stage without horizontal gestures or another settlement',async()=>{
 let tree:any;const navigate=jest.fn(),popTo=jest.fn();
 await renderer.act(async()=>{tree=renderer.create(<EarnedRewardScreen route={{params:{id:'paid-receipt',kind:'plan',minutes:10,cash:0,cashEnabled:false,quantity:1}} as any} navigation={{navigate,popTo,canGoBack:()=>false} as any}/>)});
 expect(tree.root.findAll((n:any)=>n.type===View&&n.props.testID==='reward-page-earned')).toHaveLength(1);
 expect(tree.root.findAll((n:any)=>n.type===View&&n.props.testID==='reward-page-next')).toHaveLength(0);
 expect(tree.root.findAllByType(ScrollView).some((n:any)=>n.props.horizontal||n.props.pagingEnabled)).toBe(false);
 const next=tree.root.findAll((n:any)=>n.props.label==='다음'&&typeof n.props.onPress==='function')[0];
 await renderer.act(async()=>next.props.onPress());
 expect(tree.root.findAll((n:any)=>n.type===View&&n.props.testID==='reward-page-earned')).toHaveLength(0);
 expect(tree.root.findAll((n:any)=>n.type===View&&n.props.testID==='reward-page-next')).toHaveLength(1);
 expect(mockUpdate).not.toHaveBeenCalled();expect(navigate).not.toHaveBeenCalled();expect(popTo).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});
