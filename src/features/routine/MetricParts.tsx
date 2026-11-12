// 홈 숫자 3개 공통 틀(BL-20, 결정 #14): 큰 숫자 → 이번 주 → 내역 → 관련 설정. 시트와 상세 화면이 같은 부품을 쓴다.
import React,{ReactNode} from 'react';
import {Pressable,Text,View} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {useTheme} from '../../theme/ThemeContext';
import {space,type} from '../../theme/tokens';
import {usePriorityVisuals} from './PriorityUI';
import {Action,CardView,Copy,Icon,Link,u} from './ui';
import {useHoldButtonNudge,useReducedMotion} from './motion';
import type {WeekDay} from '../../lib/metricWeek';

export type MetricKind='streak'|'time'|'money';
type IconName=React.ComponentProps<typeof Icon>['name'];
/** 홈 칩과 같은 아이콘·색. 이름은 BL-08·BL-18의 칩 이름. */
export function useMetricLook(kind:MetricKind):{icon:IconName;color:string;label:string;unit:string}{
 const p=usePriorityVisuals();
 if(kind==='streak')return {icon:'flame',color:'#DF7436',label:'연속 실천',unit:'일'};
 if(kind==='time')return {icon:'timer-outline',color:p.brandInk,label:'쓸 수 있는 시간',unit:'분'};
 return {icon:'cash-outline',color:p.success,label:'쓸 수 있는 돈',unit:'원'};
}

/** 큰 숫자 카드. children은 숫자 아래 한두 줄(상태·합계). */
export function MetricHero({kind,label,value,unit,children,tip}:{kind:MetricKind;label?:string;value:number;unit?:string;children?:ReactNode;/** 이름 옆 ⓘ 같은 작은 도움말(없으면 그리지 않음) */tip?:ReactNode}){
 const look=useMetricLook(kind),{colors:c}=useTheme();
 return <CardView style={{gap:space.xs}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:6}}><Icon name={look.icon} size={16} color={look.color}/><Copy muted size={13} weight="700">{label??look.label}</Copy>{tip}</View>
  <Text testID={`metric-hero-${kind}`} accessibilityRole="header" style={{color:c.text,fontSize:40,lineHeight:46,fontWeight:'800',letterSpacing:-1}}>{value.toLocaleString('ko-KR')}<Text style={[type.heading,{color:c.text}]}> {unit??look.unit}</Text></Text>
  {children}
 </CardView>;
}

/** 이번 주 실천한 날: 동그라미 7개(대표님 결정 #14 메모). */
export function WeekDots({days,title='이번 주 실천한 날',bare=false}:{days:(WeekDay&{done:boolean})[];title?:string;/** 다른 카드 안에 넣을 때 카드 틀 없이(BL-69 보상 둘째 장). */bare?:boolean}){
 const {colors:c}=useTheme(),count=days.filter(d=>d.done).length,Frame=bare?View:CardView;
 return <Frame style={{gap:space.sm}}>
  <View style={u.between}><Copy weight="800">{title}</Copy><Copy muted size={13}>{count}일 · 최소 목표도 인정</Copy></View>
  <View testID="metric-week-dots" style={{flexDirection:'row',justifyContent:'space-between'}}>{days.map(d=><View key={d.key} accessible accessibilityLabel={`${d.label}요일 ${d.done?'실천함':d.future?'아직':'안 함'}`} style={{alignItems:'center',gap:6}}>
   <View style={{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:d.done?(d.today?c.primary:c.primarySoft):c.inputBg,borderWidth:d.today&&!d.done?1.5:0,borderColor:c.primary}}>{d.done?<Icon name="checkmark" size={17} color={d.today?c.background:c.primary}/>:null}</View>
   <Copy size={12} muted={!d.today} weight={d.today?'800':'500'}>{d.label}</Copy>
  </View>)}</View>
 </Frame>;
}

/** 이번 주 날마다 모은 양: 막대 7개. */
export function WeekBars({days,title,total,format}:{days:(WeekDay&{value:number})[];title:string;total:string;format:(n:number)=>string}){
 const {colors:c}=useTheme(),max=Math.max(1,...days.map(d=>d.value));
 return <CardView style={{gap:space.sm}}>
  <View style={u.between}><Copy weight="800">{title}</Copy><Copy muted size={13}>{total}</Copy></View>
  <View testID="metric-week-bars" style={{flexDirection:'row',alignItems:'flex-end',height:76,gap:8}}>{days.map(d=><View key={d.key} accessible accessibilityLabel={`${d.label}요일 ${d.value?format(d.value):'없음'}`} style={{flex:1,alignItems:'center',gap:5}}>
   <Copy size={11} muted={!d.today} weight={d.today?'800':'500'} numberOfLines={1}>{d.value?format(d.value):'–'}</Copy>
   <View style={{width:'70%',height:Math.max(3,d.value/max*36),borderRadius:6,backgroundColor:d.today?c.primary:c.primarySoft}}/>
   <Copy size={12} muted={!d.today} weight={d.today?'800':'500'}>{d.label}</Copy>
  </View>)}</View>
 </CardView>;
}

/** 홈에서 숫자를 누르면 뜨는 요약 시트. 바꾸는 행동은 없고 '자세히 보기'로 공통 틀 화면을 연다. */
export function MetricSheet({visible,title,onClose,onDetail,children}:{visible:boolean;title:string;onClose:()=>void;onDetail:()=>void;children:ReactNode}){
 const {colors:c}=useTheme(),insets=useSafeAreaInsets(),reduced=useReducedMotion();
 useHoldButtonNudge(visible);
 return <Modal supportedOrientations={['portrait','landscape']} visible={visible} transparent animationType={reduced?'none':'slide'} onRequestClose={onClose}>
  <View style={{flex:1,justifyContent:'flex-end',alignItems:'center',backgroundColor:'rgba(20,30,25,0.35)'}}>
   <Pressable accessibilityRole="button" accessibilityLabel={`${title} 닫기`} onPress={onClose} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
   <View testID="metric-sheet" style={{width:'100%',maxWidth:480,borderTopLeftRadius:30,borderTopRightRadius:30,backgroundColor:c.background,paddingHorizontal:16,paddingTop:12,paddingBottom:Math.max(insets.bottom,16),gap:space.sm}}>
    <View accessibilityElementsHidden style={{alignSelf:'center',width:36,height:4,borderRadius:2,backgroundColor:c.border}}/>
    <View style={u.between}><Copy size={19} weight="800">{title}</Copy><Link label="닫기" onPress={onClose}/></View>
    {children}
    <Action label="자세히 보기" icon="arrow-forward" onPress={onDetail}/>
   </View>
  </View>
 </Modal>;
}
