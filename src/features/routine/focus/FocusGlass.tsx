// 집중 새 디자인 조각(대표님 11/16 승인 시안 1·1-2·2·5): 말하기·라디오와 같은 어두운 팟캐스트식 틀에 집중 연두(#C4EA89).
// 알약·칩·아래 시트·고양이 작은 그림·단계 막대. 말하기 조각(SpeakPill 등)은 하늘 파랑이 박혀 있어 연두판을 따로 둔다.
import React from 'react';
import {ActivityIndicator,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {ExperienceModal} from '../ExperienceModal';
import {Icon} from '../ui';

type IconName=React.ComponentProps<typeof Icon>['name'];
export const FOCUS_ACCENT='#C4EA89',FOCUS_ON_ACCENT='#17251C',FOCUS_RED='#FF6961',FOCUS_RED_TEXT='#FF8A80';
export const FG='#FFFFFF',MUTED='rgba(235,235,245,0.6)',SEP='rgba(84,84,88,0.55)';

/**
 * 알약 버튼: accent(연두·검은 글자) · soft(옅은 유리·연두 글자) · glass(옅은 유리·흰 글자) · redline(빨간 테두리).
 * 시각 높이 32(big 48), 눌리는 영역 44 이상.
 */
export function FocusPill({text,label,icon,onPress,tone='soft',disabled=false,loading=false,big=false,testID}:{text:string;label?:string;icon?:IconName;onPress:()=>void;tone?:'accent'|'soft'|'glass'|'redline';disabled?:boolean;loading?:boolean;big?:boolean;testID?:string}){
 const bg=tone==='accent'?FOCUS_ACCENT:tone==='redline'?'transparent':'rgba(255,255,255,0.14)',fg=tone==='accent'?FOCUS_ON_ACCENT:tone==='redline'?FOCUS_RED_TEXT:tone==='glass'?FG:FOCUS_ACCENT;
 const h=big?48:32,slop=Math.max(0,(44-h)/2),inactive=disabled||loading;
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label??text} accessibilityState={{disabled:inactive,busy:loading}} disabled={inactive} onPress={inactive?undefined:onPress} hitSlop={{top:slop,bottom:slop,left:6,right:6}}
  style={({pressed})=>[s.pill,{minHeight:h,paddingHorizontal:big?20:13,backgroundColor:bg,opacity:disabled?.45:pressed?.75:1},tone==='redline'?s.redline:null,big?s.pillBig:null]}>
  {loading?<ActivityIndicator size="small" color={fg}/>:icon?<Icon name={icon} size={big?19:14} color={fg}/>:null}
  <Text numberOfLines={2} style={{color:fg,fontSize:big?16:13,fontWeight:'700',textAlign:'center',flexShrink:1}}>{text}</Text>
 </Pressable>;
}

/** 시트 안 칩(과목·최근 계획). 고른 칩은 연두 테두리. */
export function FocusChip({text,on=false,dashed=false,onPress,label,disabled=false}:{text:string;on?:boolean;dashed?:boolean;onPress:()=>void;label?:string;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label??text} accessibilityState={{selected:on,disabled}} disabled={disabled} onPress={disabled?undefined:onPress} hitSlop={{top:6,bottom:6}}
  style={({pressed})=>[s.chip,on?s.chipOn:null,dashed?s.chipDashed:null,{opacity:disabled?.45:pressed?.7:1}]}>
  <Text numberOfLines={1} style={[s.chipText,on?{color:FOCUS_ACCENT,fontWeight:'700'}:null,dashed?{color:FG}:null]}>{text}</Text>
 </Pressable>;
}

/** 아래에서 올라오는 어두운 시트. 바깥을 누르면 닫힌다(막 이름 `${label} 닫기`). 타이머 위에서도 쓰므로 가로 화면도 연다. */
export function FocusSheet({open,onClose,label,title,head,children,testID}:{open:boolean;onClose:()=>void;label:string;title?:string;/** 제목 줄을 대신하는 머리(고양이 + 제목 + 부제) */head?:React.ReactNode;children:React.ReactNode;testID?:string}){
 if(!open)return null;
 return <ExperienceModal trailName={label} visible transparent animationType="slide" supportedOrientations={['portrait','landscape']} onRequestClose={onClose}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.sheetFill}>
   <Pressable accessibilityRole="button" accessibilityLabel={label+' 닫기'} onPress={onClose} style={[StyleSheet.absoluteFill,s.dim]}/>
   <View testID={testID} accessibilityViewIsModal style={s.sheet}>
    <View style={s.handle}/>
    {head??(title?<Text accessibilityRole="header" style={s.sheetTitle}>{title}</Text>:null)}
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:10,paddingBottom:8}} showsVerticalScrollIndicator={false}>{children}</ScrollView>
   </View>
  </KeyboardAvoidingView>
 </ExperienceModal>;
}
/** 시트 안 작은 회색 머리글. */
export function SheetCap({children}:{children:string}){return <Text style={s.cap}>{children}</Text>}
/** 시트 아래 버튼 둘(취소 · 주 행동). */
export function SheetButtons({children}:{children:React.ReactNode}){return <View style={s.btnRow}>{children}</View>}
export const sheetInput={color:FG,fontSize:15,minHeight:46,borderRadius:12,paddingHorizontal:12,paddingVertical:10,borderWidth:1,borderColor:'rgba(196,234,137,0.6)',backgroundColor:'rgba(255,255,255,0.06)'} as const;
export const sheetInputProps={placeholderTextColor:'rgba(235,235,245,0.35)',selectionColor:FOCUS_ACCENT,keyboardAppearance:'dark' as const};

/** 글래스 작은 창 안의 줄 하나(말하기 PopRow와 같은 모양). */
export function FocusPopRow({label,sub,icon,onPress}:{label:string;sub?:string;icon?:IconName;onPress:()=>void}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={({pressed})=>[s.pop,{opacity:pressed?.6:1}]}>
  <View style={{flex:1,minWidth:0}}><Text style={s.popText}>{label}</Text>{sub?<Text style={s.popSub}>{sub}</Text>:null}</View>
  {icon?<Icon name={icon} size={18} color={FG}/>:null}
 </Pressable>;
}

/** 단계 막대 2·5·10·15·25분: 지난 단계는 연두, 지금 단계는 굵게(막대는 옅은 연두). */
export function StageBar({stages,level}:{stages:readonly number[];level:number}){
 const now=Math.max(0,level-1);
 return <View accessible accessibilityLabel={'집중 단계 '+level+'/'+stages.length+', 이번 단계 '+(stages[now]??0)+'분까지'} style={{gap:5}}>
  <View style={{flexDirection:'row',gap:4}}>{stages.map((m,i)=><View key={m} testID={'stage-'+m+(i<now?'-done':i===now&&level>0?'-now':'')} style={[s.seg,i<now?{backgroundColor:FOCUS_ACCENT}:i===now&&level>0?{backgroundColor:'rgba(196,234,137,0.45)'}:null]}/>)}</View>
  <View style={{flexDirection:'row',justifyContent:'space-between'}}>{stages.map((m,i)=><Text key={m} style={[s.segLabel,i<now?{color:FOCUS_ACCENT}:i===now&&level>0?{color:FG,fontWeight:'800'}:null]}>{m}분</Text>)}</View>
 </View>;
}

const s=StyleSheet.create({
 pill:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,borderRadius:999,alignSelf:'flex-start'},pillBig:{alignSelf:'stretch',paddingVertical:6},
 redline:{borderWidth:1.5,borderColor:FOCUS_RED},
 chip:{paddingHorizontal:11,paddingVertical:6,borderRadius:14,borderWidth:1,borderColor:'rgba(255,255,255,0.14)',backgroundColor:'rgba(118,118,128,0.2)',maxWidth:'100%'},
 chipOn:{backgroundColor:'rgba(196,234,137,0.18)',borderColor:FOCUS_ACCENT},chipDashed:{borderStyle:'dashed'},chipText:{color:'rgba(255,255,255,0.85)',fontSize:12.5},
 sheetFill:{flex:1,justifyContent:'flex-end',alignItems:'center'},dim:{backgroundColor:'rgba(0,0,0,0.45)'},
 sheet:{width:'100%',maxWidth:520,maxHeight:'88%',backgroundColor:'#1C1C1E',borderTopLeftRadius:22,borderTopRightRadius:22,paddingHorizontal:18,paddingBottom:34,gap:10},
 handle:{alignSelf:'center',width:38,height:5,borderRadius:3,backgroundColor:'rgba(255,255,255,0.3)',marginTop:8,marginBottom:4},
 sheetTitle:{color:FG,fontSize:18,fontWeight:'800'},
 cap:{color:MUTED,fontSize:12.5,fontWeight:'600',marginTop:2},
 btnRow:{flexDirection:'row',gap:10,marginTop:6},
 pop:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,paddingHorizontal:16,paddingVertical:8},popText:{color:FG,fontSize:15,fontWeight:'600'},popSub:{color:MUTED,fontSize:12,marginTop:2},
 seg:{flex:1,height:6,borderRadius:3,backgroundColor:'rgba(255,255,255,0.16)'},
 segLabel:{fontSize:11,color:MUTED,fontWeight:'600'},
});
