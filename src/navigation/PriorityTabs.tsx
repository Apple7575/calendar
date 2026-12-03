import {EntryWelcomeBanner} from './EntryWelcomeBanner';
import {TabTransitionFeedback} from './TabTransitionFeedback';
import React,{useEffect} from 'react';
import {Platform} from 'react-native';
import {BottomTabBarHeightCallbackContext,BottomTabBarProps,createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {DashboardScreen} from '../features/routine/DashboardScreen';
import {StudyHomeScreen} from '../features/routine/StudyScreens';
import {ChallengeScreen} from '../features/challenge/ChallengeScreen';
import {GoalHomeScreen} from '../features/routine/GoalHomeScreen';
import {RecordsHomeScreen} from '../features/routine/RecordsHomeScreen';
import {VideoThemed,videoTheme} from '../theme/videoTheme';
import {TodayVideosScreen} from '../features/videos/TodayVideosScreen';
import {MeasuredTabScreen} from './MeasuredTabScreen';
import {DeferredTabContent} from './DeferredTabContent';
import {beginTabMeasurement} from '../lib/tabPerformance';
import {useTheme} from '../theme/ThemeContext';
import {MainTabParamList} from './types';
import {maybeAutoBackup} from '../lib/backup';
import {refreshRemoteSwitches} from '../lib/featureFlagsRemote';
import {GLASS_BAR,GlassTabBar,type GlassTabItem} from './GlassTabBar';
import {TabBarScroll,createTabBarScrollStore} from './tabBarScroll';
import {AchievementWatcher} from '../features/routine/Celebration';
import {StreakFireWatcher} from '../features/routine/StreakRescue';
import {MascotAutoMoves} from '../features/routine/mascotVisibility';
import {guardScreen} from '../features/routine/FeatureRest';
import {useShowcase} from '../lib/showcase';
import {VideoSummaryPopup} from '../features/videos/VideoSummaryPopup';
// BL-25: 탭마다 오류 칸막이. 한 탭이 멈춰도 다른 탭·저장·보상은 그대로다.
const TodayScreen=guardScreen('tab.today',DashboardScreen,false),StudyScreen=guardScreen('tab.study',StudyHomeScreen),GoalScreen=guardScreen('tab.goal',GoalHomeScreen),RecordsScreen=guardScreen('tab.records',RecordsHomeScreen),LearnScreen=guardScreen('tab.learn',TodayVideosScreen);
const TodayTab=()=> <MeasuredTabScreen name="Today"><TodayScreen/></MeasuredTabScreen>;
const StudyTab=()=> <DeferredTabContent name="Study"><MeasuredTabScreen name="Study"><StudyScreen/></MeasuredTabScreen></DeferredTabContent>;
const ChallengeGuard=guardScreen('tab.challenge',ChallengeScreen);
const ChallengeTab=()=> <DeferredTabContent name="Challenge"><MeasuredTabScreen name="Challenge"><ChallengeGuard/></MeasuredTabScreen></DeferredTabContent>;
const GoalTab=()=> <DeferredTabContent name="GoalTab"><MeasuredTabScreen name="GoalTab"><GoalScreen/></MeasuredTabScreen></DeferredTabContent>;
const RecordsTab=()=> <DeferredTabContent name="Records"><MeasuredTabScreen name="Records"><RecordsScreen/></MeasuredTabScreen></DeferredTabContent>;
const LearnTab=()=> <DeferredTabContent name="Learn"><MeasuredTabScreen name="Learn"><LearnScreen/></MeasuredTabScreen></DeferredTabContent>;
const Tab=createBottomTabNavigator<MainTabParamList>();
// CEO CK7C9: no appear fade; tab press feedback remains unchanged.
export const TAB_FADE_MS=0;
const items:Record<string,GlassTabItem>={Today:{label:'오늘',icon:'sunny-outline',active:'sunny'},Study:{label:'학습',icon:'layers-outline',active:'layers'},Challenge:{label:'챌린지',icon:'mic-outline',active:'mic'},GoalTab:{label:'목표',icon:'flag-outline',active:'flag'},Learn:{label:'비디오',icon:'play-circle-outline',active:'play-circle'},Records:{label:'기록',icon:'journal-outline',active:'journal'}};
function TabBar({state,navigation}:BottomTabBarProps){
 const theme=useTheme(),c=theme.colors,videoRed=videoTheme(theme).colors.primary;
 // BL-52: 직접 그린 탭 막대라 실제 높이를 알려 준다. 안 알리면 BottomTabBarHeightContext가 라이브러리 추정값에 머문다.
 // 11/15 글래스 막대는 화면 위에 떠 있으므로, 탭 화면의 Page가 이 높이만큼 아래를 비워 마지막 줄이 가리지 않게 한다.
 const onHeight=React.useContext(BottomTabBarHeightCallbackContext);
 const tint=(route:string,selected:boolean)=>selected?(route==='Learn'?videoRed:c.primary):GLASS_BAR.idle;
 const press=(i:number)=>{const route=state.routes[i],selected=i===state.index,startedAt=performance.now();const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});if(!selected&&!event.defaultPrevented){beginTabMeasurement(state.routes[state.index].name,route.name,startedAt);navigation.navigate(route.name,route.params)}};
 return <GlassTabBar state={state} navigation={navigation} items={items} tint={tint} onPressTab={press} onLongPressTab={i=>navigation.emit({type:'tabLongPress',target:state.routes[i].key})} onLayout={e=>onHeight?.(e.nativeEvent.layout.height)}/>;
}
export function MainTabs(){const showcase=useShowcase(),[tabScroll]=React.useState(createTabBarScrollStore);useEffect(()=>{if(showcase)return;let task=0;const frame=requestAnimationFrame(()=>{task=requestAnimationFrame(()=>{void maybeAutoBackup();void refreshRemoteSwitches()})});return()=>{cancelAnimationFrame(frame);if(task)cancelAnimationFrame(task)}},[showcase]);/* BL-39: 예시 모드에서는 자동 백업·원격 스위치를 부르지 않는다 */return <><EntryWelcomeBanner/><TabTransitionFeedback/><MascotAutoMoves.Provider value={true}><TabBarScroll.Provider value={tabScroll}><Tab.Navigator initialRouteName="Today" tabBar={props=><TabBar {...props}/>} detachInactiveScreens={Platform.OS!=='web'} screenOptions={{headerShown:false,freezeOnBlur:Platform.OS!=='web',animation:'none'}}><Tab.Screen name="Today" component={TodayTab}/><Tab.Screen name="Study" component={StudyTab}/><Tab.Screen name="Challenge" component={ChallengeTab}/><Tab.Screen name="GoalTab" component={GoalTab}/><Tab.Screen name="Learn" component={LearnTab}/><Tab.Screen name="Records" component={RecordsTab}/></Tab.Navigator></TabBarScroll.Provider></MascotAutoMoves.Provider>{showcase?null:<><AchievementWatcher/><StreakFireWatcher/><VideoThemed><VideoSummaryPopup/></VideoThemed></>}</>}
