/** Isolated review entry. Actual screen components, memory-only fixture; never imported by app. */
import React,{useState} from 'react';
import {registerRootComponent} from 'expo';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {ThemeOverride} from '../../src/theme/ThemeContext';
import {getTheme} from '../../src/theme/themes';
import {emptyData,type RoutineData} from '../../src/lib/routineModel';
import {RoutineContext,type RoutineValue} from '../../src/features/routine/RoutineProvider';
import {GoalHomeScreen} from '../../src/features/routine/GoalHomeScreen';
import {WeekCheckScreen} from '../../src/features/routine/WeekCheckScreen';

const params=new URLSearchParams(window.location.search),Stack=createNativeStackNavigator();
const missed=(day:string)=>({startAt:'08:30',setAt:'2026-11-01T12:00:00.000Z',outcome:{status:'missed',at:'2026-11-05T12:00:00.000Z',day,minutes:10,won:0}});
const fixture={...emptyData(),goals:[{id:'review-goal',title:'일본어 문법 공부하기',why:'매일 조금씩 이어 가요.',weeklyTargetDays:4,links:{subjects:[],deckIds:[]},createdAt:'2026-11-01T12:00:00.000Z',updatedAt:'2026-11-01T12:00:00.000Z'}],
 dayPromises:{'2026-11-03':missed('2026-11-03'),'2026-11-05':missed('2026-11-05')},
 promiseReasons:{'2026-11-03':{reason:'oversleep',at:'2026-11-03T13:00:00.000Z'},'2026-11-05':{reason:'oversleep',at:'2026-11-05T13:00:00.000Z'}}} as RoutineData;

function Preview(){
 const [data,setData]=useState(fixture);
 const update=(change:(current:RoutineData)=>RoutineData)=>new Promise<void>((resolve,reject)=>{
  // Reviewer explicitly settles this real Promise. No disk/cloud/reward/native effects.
  (window as any).__ethanReview={resolve:()=>{setData(current=>change(current));resolve();},reject:()=>reject(new Error('검수 예시: 저장하지 못했어요.'))};
 });
 const value={data,dayKey:'2026-11-09',now:new Date('2026-11-09T12:00:00.000Z'),ready:true,error:null,native:null,update,updateNow:update,readSaved:()=>data,refreshNative:async()=>{}} as unknown as RoutineValue;
 return <SafeAreaProvider><ThemeOverride theme={getTheme(params.get('theme')==='dark'?'dark':'routine')}><RoutineContext.Provider value={value}>
  <NavigationContainer><Stack.Navigator initialRouteName={params.get('screen')==='week'?'WeekCheck':'GoalHome'} screenOptions={{headerShown:false,animation:'none'}}>
   <Stack.Screen name="GoalHome" component={GoalHomeScreen}/>
   <Stack.Screen name="Main" component={GoalHomeScreen}/>
   <Stack.Screen name="WeekCheck" component={WeekCheckScreen as React.ComponentType<any>}/>
  </Stack.Navigator></NavigationContainer>
 </RoutineContext.Provider></ThemeOverride></SafeAreaProvider>;
}
registerRootComponent(Preview);
