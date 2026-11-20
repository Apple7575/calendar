import React from 'react';
import {Pressable,Text,View} from 'react-native';
import {youtubeVideoId} from '../../lib/youtubeTranscript';
import {RootScreenProps} from '../../navigation/types';
import {stdControl,stdRadius,stdType} from '../../theme/standard';
import type {LinkDigest} from '../../../supabase/functions/_shared/speakingDigest';
import {Icon,Page} from './ui';
import {GlassButton} from './radio/GlassButton';
import {SpeakingThemed,SPEAKING_ACCENT} from './speaking/speakingTheme';
import {StdCard,StdSection,StdText,useStd} from './std';

/**
 * 11/20 #5DSYE "AI 정리 읽기" 줄: 링크 질문 화면(방금 만든 질문·저장한 묶음)과 말하기 화면이 같이 쓴다.
 * 정리가 없으면 onMake가 있을 때만 [AI 정리 만들기]를 낸다. 만드는 중에는 누를 수 없다.
 */
export function DigestRow({state,onRead,onMake,testID}:{state:'ready'|'busy'|'make';onRead?:()=>void;onMake?:()=>void;testID?:string}){
 const {c}=useStd(),ready=state==='ready',busy=state==='busy',onPress=ready?onRead:busy?undefined:onMake;
 const title=ready?'AI 정리 읽기':busy?'AI 정리 만드는 중…':'AI 정리 만들기';
 const sub=ready?'영상을 안 봐도 내용을 알 수 있어요':busy?'조금만 기다려 주세요. 질문은 먼저 볼 수 있어요.':'누르면 AI 답변 1회로 내용을 정리해요';
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={title} accessibilityState={{disabled:!onPress,busy}} disabled={!onPress} onPress={onPress}
  style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,minHeight:stdControl.row,paddingVertical:10,paddingHorizontal:14,borderRadius:stdRadius.card,backgroundColor:pressed?c.pressed:c.surface,opacity:busy?.7:1})}>
  <View style={{width:stdControl.tile,height:stdControl.tile,borderRadius:stdRadius.tile,alignItems:'center',justifyContent:'center',backgroundColor:c.pressed}}><Icon name={ready?'reader-outline':'sparkles'} size={19} color={SPEAKING_ACCENT}/></View>
  <View style={{flex:1,minWidth:0,gap:1}}><StdText variant="strong">{title}</StdText><StdText variant="caption" tone={2}>{sub}</StdText></View>
  {onPress?<Icon name="chevron-forward" size={18} color={c.text3}/>:null}
 </Pressable>;
}

/** 읽는 본문: 기준 body(15/22)보다 줄 사이를 넓혀 긴 글을 편하게 읽는다. */
const READ={...stdType.body,fontSize:16,lineHeight:26} as const;

/**
 * 11/20 #5DSYE AI 정리 화면: 영상을 못 봐도 읽을 수 있는 정리. 한 줄 요약 → 핵심 내용 → 기억할 말 → 주장 → 따져 볼 점.
 * 받은 정리를 그대로 보여 줄 뿐, 여기서 AI를 부르지 않는다.
 */
export function SpeakingLinkDigestScreen({navigation,route}:RootScreenProps<'SpeakingLinkDigest'>){
 const {title,url}=route.params,d:LinkDigest=route.params.digest;
 const video=!!(url&&youtubeVideoId(url)),what=video?'영상':'글';
 return <SpeakingThemed><Page title="AI 정리" showHeader={false}>
  <Body title={title} d={d} what={what} onBack={()=>navigation.goBack()}/>
 </Page></SpeakingThemed>;
}
function Body({title,d,what,onBack}:{title:string;d:LinkDigest;what:string;onBack:()=>void}){
 const {c}=useStd();
 return <View testID="link-digest" style={{gap:14}}>
  <View style={{flexDirection:'row',alignItems:'center',paddingTop:4}}><GlassButton icon="chevron-back" label="뒤로" onPress={onBack}/></View>
  <View style={{gap:4}}>
   <Text style={[stdType.small,{fontSize:13,lineHeight:18,color:SPEAKING_ACCENT}]}>AI 정리</Text>
   <StdText variant="title" accessibilityRole="header">{title}</StdText>
  </View>
  <StdCard padded><View style={{gap:6}}>
   <StdText variant="caption" tone={2}>한 줄 요약</StdText>
   <Text selectable lineBreakStrategyIOS="hangul-word" style={[stdType.strong,{fontSize:17,lineHeight:26,color:c.text}]}>{d.oneLine}</Text>
  </View></StdCard>

  <StdSection title="핵심 내용" right={<StdText variant="caption" tone={3}>{d.points.length+'개'}</StdText>}/>
  {d.points.map((p,i)=><View key={i} testID={'digest-point:'+i} style={{flexDirection:'row',gap:12,paddingBottom:14,borderBottomWidth:i<d.points.length-1?1:0,borderColor:c.line}}>
   <Text style={[stdType.strong,{width:22,color:SPEAKING_ACCENT,fontVariant:['tabular-nums']}]}>{i+1}</Text>
   <View style={{flex:1,minWidth:0,gap:4}}>
    <StdText variant="strong">{p.title}</StdText>
    <Text selectable lineBreakStrategyIOS="hangul-word" style={[READ,{color:c.text}]}>{p.body}</Text>
   </View>
  </View>)}

  {d.terms?.length?<>
   <StdSection title="기억할 말"/>
   <StdCard padded><View style={{gap:12}}>{d.terms.map((t,i)=><View key={i} style={{gap:2}}>
    <StdText variant="strong" color={SPEAKING_ACCENT}>{t.term}</StdText>
    <Text selectable lineBreakStrategyIOS="hangul-word" style={[stdType.body,{color:c.text2}]}>{t.meaning}</Text>
   </View>)}</View></StdCard>
  </>:null}

  {d.claim?<>
   <StdSection title={what+'이 주장하는 것'}/>
   <Text selectable lineBreakStrategyIOS="hangul-word" style={[READ,{color:c.text}]}>{d.claim}</Text>
  </>:null}

  {d.doubts?.length?<>
   <StdSection title="따져 볼 점"/>
   {d.doubts.map((x,i)=><View key={i} style={{flexDirection:'row',gap:10}}>
    <Text style={[READ,{color:c.text3}]}>•</Text>
    <Text selectable lineBreakStrategyIOS="hangul-word" style={[READ,{flex:1,color:c.text}]}>{x}</Text>
   </View>)}
  </>:null}

  <StdText variant="caption" tone={3}>{'AI가 '+what+' 내용만 보고 정리했어요. 틀리거나 빠진 곳이 있을 수 있어요.'}</StdText>
  <View style={{height:24}}/>
 </View>;
}
