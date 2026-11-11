import React,{useEffect} from 'react';
import {AccessibilityInfo,Platform,ScrollView,Text,useWindowDimensions,View} from 'react-native';
import {ExperienceNativeModal} from './ExperienceNativeModal';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import Svg,{Path} from 'react-native-svg';
import type {FeedbackOverlay} from '../../lib/experienceFeedback';
import {useAnimalCharacter} from '../../lib/animalPreference';
import {resolveFeedbackAnimal} from './animalSceneRoles';
import {useTheme} from '../../theme/ThemeContext';
import {accentRoles} from '../../theme/accentRoles';
import {koreanTitle,space,type} from '../../theme/tokens';
import {useReducedMotion} from './motion';
import {BoriMascot} from './AnimalMascot';
import {Action,Copy,Link} from './ui';

/** Ian's immutable role contract supplies only available new friends/actions; preference IDs are never rewritten. */
export function ExperienceOverlay({event,onClose,onNext,onDismiss,onUnpresentedClose,visible=true,preview=false}:{event:FeedbackOverlay;onClose:()=>void;onNext:()=>void;onDismiss?:()=>void;onUnpresentedClose?:()=>void;visible?:boolean;preview?:boolean}){
 const theme=useTheme(),{colors:c}=theme,insets=useSafeAreaInsets(),reduced=useReducedMotion(),{height,fontScale}=useWindowDimensions(),selected=useAnimalCharacter();
 const role=resolveFeedbackAnimal(event.kind,selected,{mode:'scene',reducedMotion:reduced}),penalty=event.kind==='penalty';
 const title=penalty?preview?'벌점 안내 예시':'벌점 기록을 저장했어요':event.title;
 const amounts=penalty?[event.receipt.minutes?`시간 −${event.receipt.minutes}분`:'시간 차감 없음 (0분)',event.receipt.won?`돈 −${event.receipt.won.toLocaleString('ko-KR')}원`:'돈 차감 없음 (0원)']:[];
 const result=penalty?amounts.join(' · '):event.result;
 const detail=penalty?`${event.receipt.reason}\n${preview?'이 예시는 실제 기기나 원장에 반영되지 않아요.':event.receipt.nativeConfirmed?'기기에서 열린 결과를 앱에 저장했어요.':'앱에 저장된 확정 기록이에요. 기기 반영은 상태 확인이 필요해요.'}`:event.detail;
 const accent=penalty?null:accentRoles(theme)[event.kind==='focus-rest'?'rest':'learning'];
 const backdrop=c.background;
 const heading=<Text accessibilityRole="header" {...koreanTitle.props} style={[type.heading,koreanTitle.style,{color:c.text,textAlign:'center',maxWidth:'100%',flexShrink:1}]}>{title}</Text>;
 const friend=<><BoriMascot character={role.character} action={role.action} frame={role.render==='still'?role.frame:undefined} size={fontScale>=1.4?120:Math.max(120,Math.min(220,height*.28))} interactive={false} autoMove={false} staticPose={reduced}/><Copy muted variant="caption">{role.usedIdleFallback?'기본 대기 동작':role.actionName}</Copy></>;
 useEffect(()=>{AccessibilityInfo.announceForAccessibility(`${title}. ${result}. ${detail}`)},[event.key,title,result,detail]);
 return <ExperienceNativeModal kind="feedback" visible={visible} onDismiss={onDismiss} onUnpresentedClose={onUnpresentedClose} supportedOrientations={['portrait','landscape']} animationType={reduced||Platform.OS==='web'?'none':'fade'} onRequestClose={onClose}>
  <View testID="experience-overlay" accessibilityViewIsModal style={{flex:1,backgroundColor:backdrop,paddingTop:insets.top,paddingBottom:insets.bottom,paddingLeft:Math.max(insets.left,space.md),paddingRight:Math.max(insets.right,space.md)}}>
   <View style={{alignItems:'flex-end'}}><Link label="닫기" onPress={onClose}/></View>
   <ScrollView contentContainerStyle={{flexGrow:1,alignItems:'center',justifyContent:'center',gap:space.md,paddingVertical:space.md}}>
    <View style={{maxWidth:'100%',paddingHorizontal:space.md,paddingVertical:space.xs,borderRadius:20,backgroundColor:accent?.soft??c.inputBg,flexDirection:'row',alignItems:'center',gap:space.xs}}>
     {accent?<View accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={accent.icon} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round"><Path d={event.kind==='focus-rest'?'M20.9 13.2A8.6 8.6 0 0 1 10.8 3.1 9 9 0 1 0 20.9 13.2Z':'M3 4h6c2 0 3 1 3 2v14c0-2-1-3-3-3H3V4Zm18 0h-6c-2 0-3 1-3 2v14c0-2 1-3 3-3h6V4Z'}/></Svg></View>:null}
     <Copy variant="caption" style={accent?{color:accent.ink,flexShrink:1}:undefined}>{preview?'미리보기 · 실제 저장·차감 없음':penalty?'벌점 안내':event.kind==='focus-start'?'집중 시작':event.kind==='focus-rest'?'집중 후 휴식':'복습 마무리'}</Copy>
    </View>
    {event.kind==='review-complete'?<>{heading}{friend}</>:<>{friend}{heading}</>}
    <View testID="experience-result" style={{alignSelf:'stretch',gap:space.xs,padding:space.sm,borderRadius:20,backgroundColor:penalty?c.inputBg:event.kind==='review-complete'?c.card:event.kind==='focus-rest'?c.surface:c.primarySoft}}>
     {(penalty?amounts:[result]).map(line=><Text key={line} {...koreanTitle.props} style={[type.title,koreanTitle.style,{color:c.text,textAlign:'center',maxWidth:'100%',flexShrink:1,fontVariant:['tabular-nums']}]}>{line}</Text>)}
    </View>
    <Copy style={{textAlign:'center',maxWidth:'100%',flexShrink:1}}>{detail}</Copy>
    {penalty?<Copy muted variant="caption">확인하거나 닫아도 다시 차감하지 않아요.</Copy>:null}
   </ScrollView>
   <View style={{gap:space.xs,paddingVertical:space.sm}}><Action label={penalty?'확인하고 계속하기':event.next?.label??'계속하기'} onPress={onNext}/></View>
  </View>
 </ExperienceNativeModal>;
}
