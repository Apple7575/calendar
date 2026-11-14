/** Isolated web review entry, not imported by the app. Public corpus + in-memory gate status only. */
import React from 'react';
import {registerRootComponent} from 'expo';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import {NavigationContainer} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import {Text,View} from 'react-native';
import n3 from '../../../assets/decks/n3-vocabulary.json';
import {emptyData,mergePublishedDeck} from '../../lib/routineModel';
import {RoutineContext,type RoutineValue} from './RoutineProvider';
import {UseGateScreen} from './UseGateScreen';
import {ThemeOverride} from '../../theme/ThemeContext';
import {getTheme} from '../../theme/themes';

const params=new URLSearchParams(window.location.search),Stack=createNativeStackNavigator();
const data=mergePublishedDeck(emptyData(),{...n3,schema:'routine.japanese-deck.v1'});
const first=['改札','価格'].map(text=>data.words.find(w=>w.front===text)).filter((w):w is NonNullable<typeof w>=>!!w);
data.words=[...first,...data.words.filter(w=>!first.some(f=>f.id===w.id))].slice(0,10).map(w=>({...w,card:{...w.card,reps:2}}));
if(params.has('empty'))data.words=[];
if(params.has('blank')&&data.words[0])data.words=[{...data.words[0],back:''}];
const noop=async()=>{};
// No RoutineProvider is mounted: no actual account, backup, sync or reward effects run.
const fixture={data,native:{supportsUseGate:true,useGate:true,usingRewards:true,passMinutesLeft:0},refreshNative:noop,ready:true} as unknown as RoutineValue;
function Preview(){
 return <SafeAreaProvider><ThemeOverride theme={getTheme(params.get('theme')==='light'?'routine':'dark')}><RoutineContext.Provider value={fixture}>
  <NavigationContainer initialState={{index:1,routes:[{name:'PreviewHome'},{name:'UseGate'}]}}><Stack.Navigator screenOptions={{headerShown:false}}>
   <Stack.Screen name="PreviewHome" component={()=> <View><Text>입장 체크를 닫았어요 · 검수 예시</Text></View>}/>
   <Stack.Screen name="UseGate" component={UseGateScreen as React.ComponentType<any>}/>
  </Stack.Navigator></NavigationContainer>
 </RoutineContext.Provider></ThemeOverride></SafeAreaProvider>;
}
registerRootComponent(Preview);
