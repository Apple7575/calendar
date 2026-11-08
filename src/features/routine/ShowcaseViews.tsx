import React from 'react';
import {Pressable,Text,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {setShowcase,showcaseAllows} from '../../lib/showcase';
import {Action,Copy} from './ui';

/** BL-39: 예시 기록 모드임을 위쪽에 작게 알린다. 캡처에도 "예시"가 남는다. 누르면 바로 끈다. */
export function ShowcaseBadge(){
 const {colors:c}=useTheme(),insets=useSafeAreaInsets();
 return <View pointerEvents="box-none" style={{position:'absolute',top:insets.top+2,left:0,right:0,alignItems:'center'}}>
  <Pressable testID="showcase-badge" accessibilityRole="button" accessibilityLabel="예시 기록 모드 끄기" onPress={()=>setShowcase(false)} hitSlop={8}
   style={{paddingHorizontal:space.sm,paddingVertical:3,borderRadius:999,backgroundColor:c.primarySoft,borderWidth:1,borderColor:c.border}}>
   <Text style={{color:c.text,fontSize:11,fontWeight:'700'}}>예시 기록 · 누르면 끄기</Text>
  </Pressable>
 </View>;
}

/** BL-39: 예시 모드에서 열지 않는 화면(큰 타이머·잠금·백업·말하기·일기 등) 대신 보여 준다. 아무 기록도 바꾸지 않는다. */
export function ShowcaseBlocked({route,onBack}:{route:string;onBack:()=>void}){
 const {colors:c}=useTheme();
 return <View testID={'showcase-blocked:'+route} style={{flex:1,justifyContent:'center',padding:space.lg,gap:space.md,backgroundColor:c.background}}>
  <Copy variant="section">예시 기록 모드에서는 열지 않아요</Copy>
  <Copy variant="body" muted>타이머·잠금·백업처럼 실제 기록과 기기를 바꾸는 화면이에요. 예시 모드를 끄면 원래대로 쓸 수 있어요.</Copy>
  <Action label="돌아가기" onPress={onBack}/>
  <Action secondary label="예시 모드 끄기" onPress={()=>setShowcase(false)}/>
 </View>;
}

/** BL-39: 예시 기록 모드에서는 허용 목록 밖 화면(큰 타이머·잠금·백업·말하기·일기·설정 등)을 그리지 않고 막는 화면을 보여 준다. */
export function showcaseLayout({route,navigation,children}:{route:{name:string};navigation:{canGoBack():boolean;goBack():void;popToTop():void};children:React.ReactElement}){
  if(showcaseAllows(route.name))return children;
  return <ShowcaseBlocked route={route.name} onBack={()=>{if(navigation.canGoBack())navigation.goBack();else navigation.popToTop();}}/>;
}
