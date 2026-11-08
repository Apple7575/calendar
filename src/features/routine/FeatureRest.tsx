import React from 'react';
import {View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {copyStrangeReport,STRANGE_COPIED,STRANGE_FAILED} from '../../lib/strangeCopy';
import {FeatureBoundary} from './FeatureBoundary';
import {Action,Copy,Link} from './ui';

/**
 * BL-25 칸막이가 멈춘 화면 대신 보여 주는 "잠시 쉬어요" 화면. 기록·보상·저장은 바깥에서 그대로 돈다.
 * 나가는 길: 다시 해 보기 · 오늘로 돌아가기 · 긴급 해제(앱이 멈춰도 스크린타임 차단은 남을 수 있어서, 결정 #32).
 */
export function FeatureRest({retry,home=true,area='screen'}:{retry:()=>void;home?:boolean;area?:string}){
 const {colors:c}=useTheme(),navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const go=(to:()=>void)=>()=>{try{to();}catch{/* 길이 없으면 그대로 둔다 */}};
 // BL-31: 멈춘 칸 이름과 최근 발자국을 복사한다(보내지 않음). 기록 상태는 이 화면이 모르니 넘기지 않는다.
 const [strange,setStrange]=React.useState('');
 const copyStrange=()=>{void copyStrangeReport('rest.'+area,null).then(ok=>setStrange(ok?STRANGE_COPIED:STRANGE_FAILED));};
 return <SafeAreaView style={{flex:1,backgroundColor:c.background}}><View testID={'feature-rest:'+area} style={{flex:1,justifyContent:'center',padding:space.lg,gap:space.md}}>
  <Copy variant="section">이 화면은 잠시 쉬어요</Copy>
  <Copy variant="body" muted>그리다가 문제가 생겼어요. 기록과 보상은 그대로 저장돼요.</Copy>
  <Action label="다시 해 보기" onPress={retry}/>
  {home?<Action secondary label="오늘로 돌아가기" onPress={go(()=>{navigation.navigate('Main',{screen:'Today'});retry();})}/>:null}
  <Action secondary label="긴급 해제" onPress={go(()=>navigation.navigate('EmergencyUnlock'))}/>
  <Link label="이상해요 · 상황 복사" trail="이상해요" onPress={copyStrange}/>
  {strange?<Copy variant="caption" muted>{strange}</Copy>:null}
 </View></SafeAreaView>;
}

/** 화면 하나를 칸막이로 감싼다. 컴포넌트 밖에서 한 번만 불러서, 그릴 때마다 새 화면이 되지 않게 한다. */
export function guardScreen<P extends object>(name:string,Screen:React.ComponentType<P>,home=true):React.ComponentType<P>{
 function Guarded(props:P){return <FeatureBoundary name={name} fallback={retry=><FeatureRest retry={retry} home={home} area={name}/>}><Screen {...props}/></FeatureBoundary>;}
 Guarded.displayName='Guarded('+name+')';
 return Guarded;
}
