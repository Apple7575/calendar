// 11/19 디자인 기준(theme/standard.ts)의 작은 부품: 글자·평평한 버튼·목록 줄·묶음 제목·카드.
// 오늘 홈과 단어 학습 화면부터 쓴다. 다른 화면은 그대로 둔다(한꺼번에 바꾸지 않는다).
// 테스트가 react-native를 일부만 흉내 내도 돌도록 View·Text·Pressable과 ui의 Icon만 쓴다.
import React,{ReactNode} from 'react';
import {Pressable,Text,View} from 'react-native';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {stdColors,stdControl,stdRadius,stdType,type StdTypeRole} from '../../theme/standard';
import {noteTap,tapName} from '../../lib/trail';
import {Icon} from './ui';

type IconName=React.ComponentProps<typeof Icon>['name'];
/** 누를 때 가벼운 진동(ui의 Action·Link와 같은 tapLight). 테스트처럼 진동 모듈을 못 부르는 곳에서는 조용히 건너뛴다. */
function haptic(){try{(require('../../lib/haptics') as typeof import('../../lib/haptics')).tapLight();}catch{/* 진동이 버튼을 막지 않는다 */}}
export function useStd(){const theme=useTheme();return {theme,c:stdColors(theme),role:colorRoles(theme)};}

export function StdText({variant='body',tone=1,color,children,numberOfLines,center=false,testID,accessibilityRole,accessibilityLabel}:{variant?:StdTypeRole;tone?:1|2|3;color?:string;children:ReactNode;numberOfLines?:number;center?:boolean;testID?:string;accessibilityRole?:'header'|'text';accessibilityLabel?:string}){
 const {c}=useStd();
 return <Text testID={testID} accessibilityRole={accessibilityRole} accessibilityLabel={accessibilityLabel} numberOfLines={numberOfLines} lineBreakStrategyIOS="hangul-word" style={[stdType[variant],{color:color??(tone===1?c.text:tone===2?c.text2:c.text3)},center?{textAlign:'center'}:null]}>{children}</Text>;
}

/** 평평한 버튼. primary는 화면의 다음 행동 하나(기능색), secondary는 회색 면, text는 글자만. */
export function StdButton({label,onPress,kind='primary',size='large',icon,disabled=false,accessibilityLabel,testID,full=true,trail,vibrate=true,accessibilityState}:{label:string;onPress:()=>void;kind?:'primary'|'secondary'|'text';size?:'large'|'small';icon?:IconName;disabled?:boolean;accessibilityLabel?:string;testID?:string;full?:boolean;trail?:string;/** false: 예전에 진동 없던 글자 버튼 자리. */vibrate?:boolean;accessibilityState?:{expanded?:boolean}}){
 const {c,role}=useStd(),height=size==='large'?stdControl.large:stdControl.small;
 const fill=kind==='primary'?role.primary.fill:kind==='secondary'?c.pressed:'transparent',ink=kind==='primary'?role.primary.on:kind==='secondary'?c.text:c.text2;
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel??label} accessibilityState={{...accessibilityState,disabled}} disabled={disabled} onPress={()=>{if(vibrate)haptic();noteTap(tapName('StdButton',icon,trail));onPress();}}
  style={({pressed})=>({minHeight:Math.max(height,stdControl.touch),alignSelf:full?'stretch':'center',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:6,paddingHorizontal:kind==='text'?6:size==='large'?22:14,borderRadius:stdRadius.button,backgroundColor:fill,opacity:disabled?.45:pressed?.78:1})}>
  {icon?<Icon name={icon} size={size==='large'?19:17} color={ink}/>:null}
  <Text style={[size==='large'?{fontSize:17,lineHeight:23}:{fontSize:14,lineHeight:20},{fontWeight:kind==='text'?'600':'700',letterSpacing:-0.2,color:ink,textAlign:'center',flexShrink:1}]}>{label}</Text>
 </Pressable>;
}

/** 목록 한 줄: 회색 아이콘 칸·제목·설명·오른쪽. 줄 사이는 가는 선(divider). onPress가 없으면 누르는 줄이 아니다. */
export function StdRow({iconWrap,icon,iconColor,iconBare=false,title,subtitle,right,onPress,chevron=!!onPress,divider=false,disabled=false,testID,accessibilityLabel,accessibilityHint,muted=false,inset=16}:{icon?:IconName;iconColor?:string;iconBare?:boolean;title:ReactNode;subtitle?:ReactNode;right?:ReactNode;onPress?:()=>void;chevron?:boolean;divider?:boolean;disabled?:boolean;testID?:string;accessibilityLabel?:string;accessibilityHint?:string;muted?:boolean;inset?:number;/** 아이콘을 감싸는 효과(예: 완료 때 MotionEnter). */iconWrap?:(icon:React.ReactNode)=>React.ReactNode}){
 const {c}=useStd();
 const body=<>
  {icon?<View style={{width:stdControl.tile,height:stdControl.tile,borderRadius:stdRadius.tile,alignItems:'center',justifyContent:'center',backgroundColor:iconBare?'transparent':c.pressed}}>{(()=>{const node=<Icon name={icon} size={iconBare?24:19} color={iconColor??c.text}/>;return iconWrap?iconWrap(node):node})()}</View>:null}
  <View style={{flex:1,minWidth:0,gap:1}}>{typeof title==='string'?<StdText variant="strong" tone={muted?2:1}>{title}</StdText>:title}{subtitle?typeof subtitle==='string'?<StdText variant="caption" tone={2}>{subtitle}</StdText>:subtitle:null}</View>
  {right}{chevron?<Icon name="chevron-forward" size={18} color={c.text3}/>:null}
 </>;
 const style={flexDirection:'row' as const,alignItems:'center' as const,gap:12,minHeight:stdControl.row,paddingVertical:10,paddingHorizontal:inset,borderTopWidth:divider?1:0,borderColor:c.line};
 if(!onPress)return <View testID={testID} accessible={!!accessibilityLabel} accessibilityLabel={accessibilityLabel} style={style}>{body}</View>;
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel??(typeof title==='string'?title:undefined)} accessibilityHint={accessibilityHint} accessibilityState={{disabled}} disabled={disabled} onPress={()=>{noteTap(tapName('StdRow',icon));onPress();}} style={({pressed})=>({...style,backgroundColor:pressed?c.pressed:'transparent',opacity:disabled?.5:1})}>{body}</Pressable>;
}

/** 묶음 제목 줄(19/700). 오른쪽에 개수나 글자 버튼. */
export function StdSection({title,right,testID}:{title:string;right?:ReactNode;testID?:string}){
 return <View testID={testID} style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8,minHeight:stdControl.touch,marginTop:10}}><StdText variant="section" accessibilityRole="header">{title}</StdText>{right?<View style={{flexDirection:'row',alignItems:'center',gap:4}}>{right}</View>:null}</View>;
}

/** 꼭 필요한 곳에만 쓰는 면(반경 16, 테두리 없음). */
export function StdCard({children,padded=false,testID}:{children:ReactNode;padded?:boolean;testID?:string}){
 const {c}=useStd();
 return <View testID={testID} style={{backgroundColor:c.surface,borderRadius:stdRadius.card,overflow:'hidden',padding:padded?18:0}}>{children}</View>;
}

/** 아이콘만 있는 버튼(44). */
export function StdIconButton({icon,label,onPress,color,size=22,testID,disabled=false,surface=false}:{icon:IconName;label:string;onPress:()=>void;color?:string;size?:number;testID?:string;disabled?:boolean;/** 회색 면 위에 둔다(카드 안 작은 버튼). */surface?:boolean}){
 const {c}=useStd();
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={()=>{noteTap(tapName('StdIconButton',icon));onPress();}} style={({pressed})=>({width:stdControl.touch,height:stdControl.touch,borderRadius:stdControl.touch/2,alignItems:'center',justifyContent:'center',backgroundColor:pressed||surface?c.pressed:'transparent',opacity:disabled?.45:1})}><Icon name={icon} size={size} color={color??c.text}/></Pressable>;
}

/** 작은 상태 칩(평평, 반경 8). done이면 완료 아이콘과 완료색. */
export function StdChip({children,done=false}:{children:ReactNode;done?:boolean}){
 const {c,role}=useStd(),ink=done?role.success.ink:c.text2;
 return <View style={{flexDirection:'row',alignItems:'center',gap:5,minHeight:28,paddingHorizontal:10,borderRadius:stdRadius.chip,backgroundColor:c.pressed}}><Icon name={done?'checkmark-circle':'ellipse-outline'} size={14} color={ink}/><Text style={[stdType.small,{fontSize:12,lineHeight:16,color:ink}]}>{children}</Text></View>;
}

/** 가는 진행 막대(4). 색은 화면의 기능색(주 색). */
export function StdBar({value,label}:{value:number;label:string}){
 const {c,role}=useStd(),v=Math.min(1,Math.max(0,Number.isFinite(value)?value:0));
 return <View accessibilityRole="progressbar" accessibilityLabel={label} accessibilityValue={{min:0,max:100,now:Math.round(v*100)}} style={{height:4,borderRadius:2,backgroundColor:c.line,overflow:'hidden'}}><View style={{width:`${v*100}%`,height:'100%',borderRadius:2,backgroundColor:role.primary.fill}}/></View>;
}
