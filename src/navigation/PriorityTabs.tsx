import {EntryWelcomeBanner} from './EntryWelcomeBanner';
import {TabTransitionFeedback} from './TabTransitionFeedback';
import React,{useEffect} from 'react';
import {Platform,Pressable,Text,View} from 'react-native';
import {BottomTabBarHeightCallbackContext,BottomTabBarProps,createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {DashboardScreen} from '../features/routine/DashboardScreen';
import {StudyHomeScreen} from '../features/routine/StudyScreens';
import {GoalHomeScreen} from '../features/routine/GoalHomeScreen';
import {RecordsHomeScreen} from '../features/routine/RecordsHomeScreen';
import {VideoThemed,videoTheme} from '../theme/videoTheme';
import {TodayVideosScreen} from '../features/videos/TodayVideosScreen';
import {MeasuredTabScreen} from './MeasuredTabScreen';
import {beginTabMeasurement} from '../lib/tabPerformance';
import {useTheme} from '../theme/ThemeContext';
import {MainTabParamList} from './types';
import {maybeAutoBackup} from '../lib/backup';
import {refreshRemoteSwitches} from '../lib/featureFlagsRemote';
import {useReducedMotion} from '../features/routine/motion';
import {AchievementWatcher} from '../features/routine/Celebration';
import {StreakFireWatcher} from '../features/routine/StreakRescue';
import {MascotAutoMoves} from '../features/routine/mascotVisibility';
import {guardScreen} from '../features/routine/FeatureRest';
import {useShowcase} from '../lib/showcase';
import {VideoSummaryPopup} from '../features/videos/VideoSummaryPopup';
// BL-25: 탭마다 오류 칸막이. 한 탭이 멈춰도 다른 탭·저장·보상은 그대로다.
const TodayScreen=guardScreen('tab.today',DashboardScreen,false),StudyScreen=guardScreen('tab.study',StudyHomeScreen),GoalScreen=guardScreen('tab.goal',GoalHomeScreen),RecordsScreen=guardScreen('tab.records',RecordsHomeScreen),LearnScreen=guardScreen('tab.learn',TodayVideosScreen);
const TodayTab=()=> <MeasuredTabScreen name="Today"><TodayScreen/></MeasuredTabScreen>;
const StudyTab=()=> <MeasuredTabScreen name="Study"><StudyScreen/></MeasuredTabScreen>;
const GoalTab=()=> <MeasuredTabScreen name="GoalTab"><GoalScreen/></MeasuredTabScreen>;
const RecordsTab=()=> <MeasuredTabScreen name="Records"><RecordsScreen/></MeasuredTabScreen>;
const LearnTab=()=> <MeasuredTabScreen name="Learn"><LearnScreen/></MeasuredTabScreen>;
const Tab=createBottomTabNavigator<MainTabParamList>();
// CEO CK7C9: no appear fade; tab press feedback remains unchanged.
export const TAB_FADE_MS=0;
const items:Record<string,{label:string;icon:keyof typeof Ionicons.glyphMap;active:keyof typeof Ionicons.glyphMap}>={Today:{label:'오늘',icon:'sunny-outline',active:'sunny'},Study:{label:'학습',icon:'layers-outline',active:'layers'},GoalTab:{label:'목표',icon:'flag-outline',active:'flag'},Learn:{label:'비디오',icon:'play-circle-outline',active:'play-circle'},Records:{label:'기록',icon:'journal-outline',active:'journal'}};
function TabBar({state,navigation}:BottomTabBarProps){
 const theme=useTheme(),c=theme.colors,videoRed=videoTheme(theme).colors.primary,insets=useSafeAreaInsets(),reduced=useReducedMotion();
 // BL-52: 직접 그린 탭 막대라 실제 높이를 알려 준다. 안 알리면 BottomTabBarHeightContext가 라이브러리 추정값에 머문다.
 const onHeight=React.useContext(BottomTabBarHeightCallbackContext);
 return <View onLayout={e=>onHeight?.(e.nativeEvent.layout.height)} style={{backgroundColor:c.surface,borderTopWidth:1,borderTopColor:c.border,paddingHorizontal:12,paddingTop:6,paddingBottom:Math.max(insets.bottom,9),flexDirection:'row'}}>{state.routes.map((route,i)=>{const selected=i===state.index,item=items[route.name];return <Pressable accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{selected}} aria-selected={selected} key={route.key} onPress={()=>{const startedAt=performance.now();const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});if(!selected&&!event.defaultPrevented){beginTabMeasurement(state.routes[state.index].name,route.name,startedAt);navigation.navigate(route.name,route.params)}}} onLongPress={()=>navigation.emit({type:'tabLongPress',target:route.key})} style={({pressed})=>({minHeight:57,flex:1,alignItems:'center',justifyContent:'center',gap:4,opacity:pressed?0.7:1,transform:[{scale:pressed&&!reduced?0.96:1}]})}><Ionicons name={selected?item.active:item.icon} color={selected?(route.name==='Learn'?videoRed:c.primary):c.textMuted} size={23}/><Text style={{fontSize:12,fontWeight:selected?'800':'500',color:selected?(route.name==='Learn'?videoRed:c.primary):c.textMuted}}>{item.label}</Text></Pressable>})}</View>;
}
export function MainTabs(){const showcase=useShowcase();useEffect(()=>{if(showcase)return;void maybeAutoBackup();void refreshRemoteSwitches()},[showcase]);/* BL-39: 예시 모드에서는 자동 백업·원격 스위치를 부르지 않는다 */return <><EntryWelcomeBanner/><TabTransitionFeedback/><MascotAutoMoves.Provider value={true}><Tab.Navigator initialRouteName="Today" tabBar={props=><TabBar {...props}/>} detachInactiveScreens={Platform.OS!=='web'} screenOptions={{headerShown:false,freezeOnBlur:Platform.OS!=='web',animation:'none'}}><Tab.Screen name="Today" component={TodayTab}/><Tab.Screen name="Study" component={StudyTab}/><Tab.Screen name="GoalTab" component={GoalTab}/><Tab.Screen name="Learn" component={LearnTab}/><Tab.Screen name="Records" component={RecordsTab}/></Tab.Navigator></MascotAutoMoves.Provider>{showcase?null:<><AchievementWatcher/><StreakFireWatcher/><VideoThemed><VideoSummaryPopup/></VideoThemed></>}</>}
