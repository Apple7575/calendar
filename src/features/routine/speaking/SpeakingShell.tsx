import React,{useRef} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {PlayerShell} from '../radio/FullPlayer';
import {GlassButton} from '../radio/GlassButton';
import {GlassFill,measureAnchor,type Anchor} from '../radio/GlassPopover';
import {RadioCover,coverTint} from '../RadioCovers';
import {Icon} from '../ui';
import {SPEAKING_ACCENT,SPEAKING_ON_ACCENT,SPEAKING_REC,speakingTheme} from './speakingTheme';

type IconName=React.ComponentProps<typeof Icon>['name'];
/** 위 카드 제목 글 모양(RubyText 제목에도 같은 모양). */
export const CARD_TITLE={color:'#FFFFFF',fontSize:14,lineHeight:19,fontWeight:'700' as const};
export const FG='#FFFFFF',MUTED='rgba(235,235,245,0.6)',DIM='rgba(235,235,245,0.3)';
const THEME=speakingTheme();

/** 말하기 플레이어 틀: 표지 대표색 → 어두운 그라데이션(라디오 PlayerShell과 같은 틀), 하늘 파랑 포인트. */
export function SpeakingShell({cover,tint,children}:{cover:string;/** 따라 읽기·직접 입력은 포인트색 톤 */tint?:string;children:React.ReactNode}){
 return <PlayerShell tint={tint??coverTint(cover)} theme={THEME}><View style={s.handle}/>{children}</PlayerShell>;
}

/** 위 글래스 카드: 작은 표지 · 제목 · 작은 글 · ✕. ✕는 누른 자리를 넘긴다(버릴까요 작은 창). */
export function SessionTopCard({cover,title,sub,onClose,closeLabel='닫기',titleLines=1,titleNode}:{cover:string;title:string;sub?:string;onClose:(a:Anchor)=>void;closeLabel?:string;titleLines?:number;/** 11/19 일본어 요미가나 제목(RubyText). 있으면 title 글 대신 보인다. */titleNode?:React.ReactNode}){
 const ref=useRef<View>(null);
 return <View style={s.card}>
  <GlassFill radius={16}/>
  <RadioCover id={cover} label={title} size="small"/>
  <View style={s.cardText}>{titleNode??<Text numberOfLines={titleLines} style={s.cardTitle}>{title}</Text>}{sub?<Text numberOfLines={1} style={s.cardSub}>{sub}</Text>:null}</View>
  <View ref={ref} collapsable={false}><GlassButton dark icon="close" label={closeLabel} onPress={()=>measureAnchor(ref,onClose)}/></View>
 </View>;
}

/** 오늘 보상 막대(재생바 자리): 칸 하나가 한 계단(500자 → 1,000자 → …). */
export function RewardSteps({cells,label}:{cells:number[];label:string}){
 return <View accessible accessibilityRole="progressbar" accessibilityLabel={label} style={s.steps}>
  {cells.map((v,i)=><View key={i} style={s.step}><View style={[s.stepFill,{width:`${Math.round(Math.min(Math.max(v,0),1)*100)}%`}]}/></View>)}
 </View>;
}
export function DockTimes({left,right}:{left:string;right:string}){
 return <View style={s.times}><Text style={s.time}>{left}</Text><Text style={s.timeStrong}>{right}</Text></View>;
}

/** 옆 버튼: 글래스 동그라미 + 아래 작은 이름. 이름이 곧 접근성 이름. */
export function SideButton({icon,text,label,onPress,disabled=false,iconText}:{icon?:IconName;/** 아이콘 대신 글자(Aa) */iconText?:string;text:string;label?:string;onPress:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label??text} accessibilityState={{disabled}} disabled={disabled} onPress={disabled?undefined:onPress} style={({pressed})=>[s.side,{opacity:disabled?.4:pressed?.7:1}]}>
  <View style={s.sideCircle}><GlassFill radius={24}/>{iconText?<Text style={s.sideIconText}>{iconText}</Text>:icon?<Icon name={icon} size={22} color={FG}/>:null}</View>
  <Text numberOfLines={1} style={s.sideText}>{text}</Text>
 </Pressable>;
}
/** 가운데 큰 원: 흰색(말로 답하기) · 빨강(녹음 중 멈춤) · 포인트색(보내기). */
export function MainButton({icon,text,label,tone='white',onPress,disabled=false,busy=false}:{icon:IconName;text:string;label?:string;tone?:'white'|'rec'|'accent';onPress:()=>void;disabled?:boolean;busy?:boolean}){
 const bg=tone==='rec'?SPEAKING_REC:tone==='accent'?SPEAKING_ACCENT:'#FFFFFF',fg=tone==='rec'?'#FFFFFF':tone==='accent'?SPEAKING_ON_ACCENT:'#111111';
 return <Pressable accessibilityRole="button" accessibilityLabel={label??text} accessibilityState={{disabled,busy}} disabled={disabled} onPress={disabled?undefined:onPress} style={({pressed})=>[s.main,{opacity:disabled?.4:pressed?.8:1}]}>
  <View style={[s.mainCircle,{backgroundColor:bg}]}><Icon name={icon} size={34} color={fg}/></View>
  <Text numberOfLines={1} style={s.mainText}>{text}</Text>
 </Pressable>;
}
/** 버튼 줄: 왼쪽 · 가운데 큰 원 · 오른쪽. 빈 자리는 자리만 차지한다. */
export function ControlRow({left,center,right}:{left?:React.ReactNode;center:React.ReactNode;right?:React.ReactNode}){
 return <View style={s.ctrls}><View style={s.sideSlot}>{left}</View>{center}<View style={s.sideSlot}>{right}</View></View>;
}
/** 아래 독: 보상 막대·시간·버튼 줄. */
export function SessionDock({children}:{children:React.ReactNode}){return <View style={s.dock}>{children}</View>}

/** 작은 칩(“2번 답했어요”). */
export function Chip({text,on=false}:{text:string;on?:boolean}){
 return <View style={[s.chip,on?{backgroundColor:SPEAKING_ACCENT}:null]}><Text style={[s.chipText,on?{color:SPEAKING_ON_ACCENT}:null]}>{text}</Text></View>;
}
/** 글래스 작은 창 안의 줄 하나. */
export function PopRow({label,sub,onPress,danger=false,icon,disabled=false}:{label:string;sub?:string;onPress:()=>void;danger?:boolean;icon?:IconName;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={disabled?undefined:onPress} style={({pressed})=>[s.pop,{opacity:disabled?.4:pressed?.6:1}]}>
  <View style={{flex:1,minWidth:0}}><Text style={[s.popText,danger?{color:SPEAKING_REC}:null]}>{label}</Text>{sub?<Text style={s.popSub}>{sub}</Text>:null}</View>
  {icon?<Icon name={icon} size={18} color={danger?SPEAKING_REC:FG}/>:null}
 </Pressable>;
}
export function PopTitle({children}:{children:string}){return <Text accessibilityRole="header" style={s.popTitle}>{children}</Text>}

const s=StyleSheet.create({
 handle:{alignSelf:'center',width:38,height:5,borderRadius:3,backgroundColor:'rgba(255,255,255,0.4)',marginTop:8,marginBottom:12},
 card:{flexDirection:'row',alignItems:'center',gap:10,borderRadius:16,paddingVertical:6,paddingLeft:8,paddingRight:6,borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.16)',overflow:'hidden'},
 cardText:{flex:1,minWidth:0,gap:1},cardTitle:{color:FG,fontSize:14,lineHeight:19,fontWeight:'700'},cardSub:{color:MUTED,fontSize:12},
 dock:{marginTop:'auto',paddingBottom:6,gap:8},
 steps:{flexDirection:'row',gap:4,height:6,marginTop:4},step:{flex:1,height:6,borderRadius:3,backgroundColor:'rgba(255,255,255,0.18)',overflow:'hidden'},stepFill:{height:6,borderRadius:3,backgroundColor:SPEAKING_ACCENT},
 times:{flexDirection:'row',justifyContent:'space-between',alignItems:'baseline'},time:{color:MUTED,fontSize:12,fontVariant:['tabular-nums']},timeStrong:{color:FG,fontSize:12,fontWeight:'700',fontVariant:['tabular-nums']},
 ctrls:{flexDirection:'row',alignItems:'flex-start',justifyContent:'space-between',marginTop:10,paddingHorizontal:4},
 sideSlot:{width:84,alignItems:'center'},
 side:{alignItems:'center',gap:6,minWidth:64,minHeight:44},sideCircle:{width:48,height:48,borderRadius:24,alignItems:'center',justifyContent:'center',overflow:'hidden',borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.22)'},
 sideIconText:{color:FG,fontSize:17,fontWeight:'700'},sideText:{color:MUTED,fontSize:12,fontWeight:'600'},
 main:{alignItems:'center',gap:8},mainCircle:{width:76,height:76,borderRadius:38,alignItems:'center',justifyContent:'center'},mainText:{color:FG,fontSize:13,fontWeight:'700'},
 chip:{paddingHorizontal:11,paddingVertical:6,borderRadius:999,backgroundColor:'rgba(255,255,255,0.14)'},chipText:{color:FG,fontSize:12,fontWeight:'600'},
 pop:{flexDirection:'row',alignItems:'center',gap:10,minHeight:48,paddingHorizontal:16,paddingVertical:8},popText:{color:FG,fontSize:15,fontWeight:'600'},popSub:{color:MUTED,fontSize:12,marginTop:2},
 popTitle:{color:FG,fontSize:15,fontWeight:'700',paddingHorizontal:16,paddingTop:12,paddingBottom:4},
});
