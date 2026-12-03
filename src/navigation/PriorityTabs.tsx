import React,{useEffect} from 'react';
import {Easing,InteractionManager,Pressable,Text,View} from 'react-native';
import {BottomTabBarHeightCallbackContext,BottomTabBarProps,createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {CommonActions} from '@react-navigation/native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {DashboardScreen} from '../features/routine/DashboardScreen';
import {StudyHomeScreen} from '../features/routine/StudyScreens';
import {GoalHomeScreen} from '../features/routine/GoalHomeScreen';
import {RecordsHomeScreen} from '../features/routine/RecordsHomeScreen';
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
import {HoldWhileAway} from '../features/routine/tabHold';
import {useOptionalRoutine} from '../features/routine/RoutineProvider';
import {noteTabPress,noteTabShown} from '../lib/tabTiming';
/** BL-134: 안 보는 탭은 15초 시계와 저장에 다시 그려지지 않는다. */
function held<P extends object>(Screen:React.ComponentType<P>){return function Held(props:P){return <HoldWhileAway><Screen {...props}/></HoldWhileAway>;};}
// BL-25: 탭마다 오류 칸막이. 한 탭이 멈춰도 다른 탭·저장·보상은 그대로다.
const TodayTab=guardScreen('tab.today',held(DashboardScreen),false),StudyTab=guardScreen('tab.study',held(StudyHomeScreen)),GoalTab=guardScreen('tab.goal',held(GoalHomeScreen)),RecordsTab=guardScreen('tab.records',held(RecordsHomeScreen));
/** 탭을 처음 열 때의 그리기를 앱이 한가할 때로 옮기는 간격. 한 탭씩 나눠서 그 사이의 터치가 막히지 않게 한다. */
export const TAB_PRELOAD_GAP_MS=300;
/** BL-134: 기록을 읽은 뒤 나머지 탭을 미리 그려 둔다. 처음 누를 때도 다시 누를 때처럼 바로 바뀐다. */
function TabPreloader({navigation,names}:{navigation:BottomTabBarProps['navigation'];names:string}){
 const ready=useOptionalRoutine()?.ready;
 useEffect(()=>{
  if(!ready)return;
  let timer:ReturnType<typeof setTimeout>|undefined,rest=names.split(',');
  const next=()=>{const name=rest[0];if(!name)return;rest=rest.slice(1);navigation.dispatch(CommonActions.preload(name));timer=setTimeout(next,TAB_PRELOAD_GAP_MS);};
  const task=InteractionManager.runAfterInteractions(next);
  return()=>{task.cancel();if(timer)clearTimeout(timer);};
 },[ready,navigation,names]);
 return null;
}
const Tab=createBottomTabNavigator<MainTabParamList>();
// BL-110: 탭 전환 흐림 효과는 그대로 두고 속도만 줄인다(기본 150ms 직선 → 100ms 감속). Material fade through 퇴장 100ms 기준.
export const TAB_FADE_MS=100;
const TAB_FADE_SPEC={animation:'timing' as const,config:{duration:TAB_FADE_MS,easing:Easing.out(Easing.quad)}};
const items:Record<string,{label:string;icon:keyof typeof Ionicons.glyphMap;active:keyof typeof Ionicons.glyphMap}>={Today:{label:'오늘',icon:'sunny-outline',active:'sunny'},Study:{label:'학습',icon:'layers-outline',active:'layers'},GoalTab:{label:'목표',icon:'flag-outline',active:'flag'},Records:{label:'기록',icon:'journal-outline',active:'journal'}};
function TabBar({state,navigation}:BottomTabBarProps){
 const {colors:c}=useTheme(),insets=useSafeAreaInsets(),reduced=useReducedMotion();
 // BL-52: 직접 그린 탭 막대라 실제 높이를 알려 준다. 안 알리면 BottomTabBarHeightContext가 라이브러리 추정값에 머문다.
 const onHeight=React.useContext(BottomTabBarHeightCallbackContext);
 const shownName=state.routes[state.index].name,others=state.routes.filter(r=>r.name!==shownName).map(r=>r.name).join(','),firstOthers=React.useRef(others).current;
 useEffect(()=>{const frame=requestAnimationFrame(()=>noteTabShown(shownName));return()=>cancelAnimationFrame(frame)},[shownName]);
 return <View onLayout={e=>onHeight?.(e.nativeEvent.layout.height)} style={{backgroundColor:c.surface,borderTopWidth:1,borderTopColor:c.border,paddingHorizontal:12,paddingTop:6,paddingBottom:Math.max(insets.bottom,9),flexDirection:'row'}}><TabPreloader navigation={navigation} names={firstOthers}/>{state.routes.map((route,i)=>{const selected=i===state.index,item=items[route.name];return <Pressable accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{selected}} aria-selected={selected} key={route.key} onPress={()=>{const event=navigation.emit({type:'tabPress',target:route.key,canPreventDefault:true});if(!selected&&!event.defaultPrevented){noteTabPress(route.name);navigation.navigate(route.name,route.params)}}} onLongPress={()=>navigation.emit({type:'tabLongPress',target:route.key})} style={({pressed})=>({minHeight:57,flex:1,alignItems:'center',justifyContent:'center',gap:4,opacity:pressed?0.7:1,transform:[{scale:pressed&&!reduced?0.96:1}]})}><Ionicons name={selected?item.active:item.icon} color={selected?c.primary:c.textMuted} size={23}/><Text style={{fontSize:12,fontWeight:selected?'800':'500',color:selected?c.primary:c.textMuted}}>{item.label}</Text></Pressable>})}</View>;
}
export function MainTabs(){const reduced=useReducedMotion(),showcase=useShowcase();useEffect(()=>{if(showcase)return;void maybeAutoBackup();void refreshRemoteSwitches()},[showcase]);/* BL-39: 예시 모드에서는 자동 백업·원격 스위치를 부르지 않는다 */return <><MascotAutoMoves.Provider value={true}><Tab.Navigator initialRouteName="Today" tabBar={props=><TabBar {...props}/>} screenOptions={{headerShown:false,animation:reduced?'none':'fade',transitionSpec:TAB_FADE_SPEC}}><Tab.Screen name="Today" component={TodayTab}/><Tab.Screen name="Study" component={StudyTab}/><Tab.Screen name="GoalTab" component={GoalTab}/><Tab.Screen name="Records" component={RecordsTab}/></Tab.Navigator></MascotAutoMoves.Provider>{showcase?null:<><AchievementWatcher/><StreakFireWatcher/></>}</>}
