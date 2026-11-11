import React,{useEffect} from 'react';
import {AccessibilityInfo,Modal,Platform,ScrollView,Text,useWindowDimensions,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import type {FeedbackOverlay} from '../../lib/experienceFeedback';
import {useAnimalCharacter} from '../../lib/animalPreference';
import {resolveFeedbackAnimal} from './animalSceneRoles';
import {useTheme} from '../../theme/ThemeContext';
import {space,type} from '../../theme/tokens';
import {useReducedMotion} from './motion';
import {BoriMascot} from './AnimalMascot';
import {Action,Copy,Link} from './ui';

/** Ian's immutable role contract supplies only available new friends/actions; preference IDs are never rewritten. */
export function ExperienceOverlay({event,onClose,onNext}:{event:FeedbackOverlay;onClose:()=>void;onNext:()=>void}){
 const {colors:c}=useTheme(),insets=useSafeAreaInsets(),reduced=useReducedMotion(),{height,fontScale}=useWindowDimensions(),selected=useAnimalCharacter();
 const role=resolveFeedbackAnimal(event.kind,selected,{mode:'scene',reducedMotion:reduced}),penalty=event.kind==='penalty';
 const title=penalty?'벌점 기록을 저장했어요':event.title;
 const result=penalty?[event.receipt.minutes?`시간 −${event.receipt.minutes}분`:'시간 차감 없음 (0분)',event.receipt.won?`돈 −${event.receipt.won.toLocaleString('ko-KR')}원`:'돈 차감 없음 (0원)'].join(' · '):event.result;
 const detail=penalty?`${event.receipt.reason}\n${event.receipt.nativeConfirmed?'기기에서 열린 결과를 앱에 저장했어요.':'앱에 저장된 확정 기록이에요. 기기 반영은 상태 확인이 필요해요.'}`:event.detail;
 useEffect(()=>{AccessibilityInfo.announceForAccessibility(`${title}. ${result}. ${detail}`)},[event.key,title,result,detail]);
 return <Modal visible supportedOrientations={['portrait','landscape']} animationType={reduced||Platform.OS==='web'?'none':'fade'} onRequestClose={onClose}>
  <View testID="experience-overlay" accessibilityViewIsModal style={{flex:1,backgroundColor:c.background,paddingTop:insets.top,paddingBottom:insets.bottom,paddingLeft:Math.max(insets.left,space.md),paddingRight:Math.max(insets.right,space.md)}}>
   <View style={{alignItems:'flex-end'}}><Link label="닫기" onPress={onClose}/></View>
   <ScrollView contentContainerStyle={{flexGrow:1,alignItems:'center',justifyContent:'center',gap:space.md,paddingVertical:space.md}}>
    <Copy variant="caption">{penalty?'벌점 안내':'지금의 한 걸음'}</Copy>
    <BoriMascot character={role.character} action={role.action} frame={role.render==='still'?role.frame:undefined} size={fontScale>=1.4?120:Math.max(120,Math.min(220,height*.28))} interactive={false} autoMove={false} staticPose={reduced}/>
    <Copy muted variant="caption">{role.usedIdleFallback?'기본 대기 동작':role.actionName}</Copy>
    <Text accessibilityRole="header" style={[type.heading,{color:c.text,textAlign:'center'}]}>{title}</Text>
    <Text testID="experience-result" style={[type.title,{color:c.text,textAlign:'center',fontVariant:['tabular-nums']}]}>{result}</Text>
    <Copy style={{textAlign:'center'}}>{detail}</Copy>
    {penalty?<Copy muted variant="caption">확인하거나 닫아도 다시 차감하지 않아요.</Copy>:null}
   </ScrollView>
   <View style={{gap:space.xs,paddingVertical:space.sm}}><Action label={penalty?'확인하고 계속하기':event.next?.label??'계속하기'} onPress={onNext}/></View>
  </View>
 </Modal>;
}
