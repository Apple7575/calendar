import React,{useState} from 'react';
import {Text,View,useWindowDimensions} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {goalHalfway,setGoalHalfwayChoice,type GoalHalfwayChoice} from '../../lib/goalHalfway';
import {readableGoalDate} from '../../lib/primaryGoal';
import type {Goal} from '../../lib/routineGoals';
import {RootStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {koreanTitle,radii,space} from '../../theme/tokens';
import {FeatureBoundary} from './FeatureBoundary';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Notice,u} from './ui';

const BAR_UNIT=8,BAR_AREA=56;

function Cell({title,value,note,big}:{title:string;value:string;note:string;big:boolean}){
 const {colors:c}=useTheme();
 return <View style={{...(big?{}:{flex:1}),backgroundColor:c.inputBg,borderRadius:radii.chip,padding:12,gap:space.xxs}}>
  <Copy variant="caption" muted>{title}</Copy>
  <Copy size={20} weight="800">{value}</Copy>
  <Copy variant="caption" muted>{note}</Copy>
 </View>;
}

function Bars({weeks,target}:{weeks:{n:number;days:number}[];target:number}){
 const {colors:c}=useTheme(),title=`지난 ${weeks.length}주 공부한 날`;
 return <View style={{gap:space.xs}}>
  <View style={[u.between,{gap:space.sm,flexWrap:'wrap'}]}><Copy variant="label">{title}</Copy><Copy variant="caption" muted>{`점선은 주 목표 ${target}일`}</Copy></View>
  <View testID="goal-halfway-bars" accessible accessibilityLabel={`${title} ${weeks.map(w=>w.days).join(', ')}일, 주 목표 ${target}일`} style={{gap:space.xxs}}>
   <View style={{height:BAR_AREA,flexDirection:'row',alignItems:'flex-end',gap:8}}>
    <View testID="goal-halfway-target" style={{position:'absolute',left:0,right:0,bottom:target*BAR_UNIT,borderTopWidth:1,borderStyle:'dashed',borderColor:c.textMuted}}/>
    {weeks.map((w,i)=><View key={w.n} style={{flex:1,alignItems:'center'}}><View style={{width:'70%',height:Math.max(3,w.days*BAR_UNIT),borderRadius:6,backgroundColor:i===weeks.length-1?c.primary:c.primarySoft}}/></View>)}
   </View>
   <View style={{flexDirection:'row',gap:8}}>
    {weeks.map(w=><View key={w.n} style={{flex:1,alignItems:'center'}}><Copy variant="caption" weight="700">{`${w.days}일`}</Copy><Copy variant="caption" muted>{`${w.n}주`}</Copy></View>)}
   </View>
  </View>
 </View>;
}

function Card({goal,today}:{goal:Goal;today:string}){
 const {data,update}=useRoutine(),theme=useTheme(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{fontScale}=useWindowDimensions(),big=fontScale>=1.3,[busy,setBusy]=useState(false),[error,setError]=useState('');
 const half=goalHalfway(data,goal,today);
 if(!half)return null;
 const answer=async(choice:GoalHalfwayChoice)=>{
  setBusy(true);setError('');
  try{
   await update(current=>setGoalHalfwayChoice(current,goal.id,choice));
   if(choice!=='keep')nav.navigate('GoalDetail',{goalId:goal.id,open:'edit'});
  }catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요. 다시 시도해 주세요.');}
  finally{setBusy(false);}
 };
 const cell=big?undefined:{flex:1};
 return <CardView>
  <Text {...koreanTitle.props} accessibilityRole="header" accessibilityLabel={`${goal.title} 기간의 절반이 지났어요`} style={[koreanTitle.style,{color:theme.colors.text,fontSize:22,lineHeight:30,fontWeight:'800'}]}>기간의 절반이 지났어요</Text>
  <Copy muted>{`${readableGoalDate(half.startedOn)} ~ ${readableGoalDate(half.dueOn)} · ${half.days}일`}</Copy>
  <Copy variant="caption" muted>{`${half.remainingLabel} 동안 공부하게 될 날`}</Copy>
  <View testID="goal-halfway-compare" style={{flexDirection:big?'column':'row',gap:space.xs}}>
   {half.projected===null?<Cell big={big} title="지금 속도면" value="아직 없어요" note="공부 기록이 쌓이면 보여요"/>:<Cell big={big} title="지금 속도면" value={`약 ${half.projected}일`} note={`주 ${half.pace}일 꼴`}/>}
   <Cell big={big} title={`주 ${half.targetDays}일이면`} value={`${half.targetProjected}일`} note="처음 정한 주 목표"/>
  </View>
  <Bars weeks={half.weeks} target={half.targetDays}/>
  <Action label="그대로 가기" disabled={busy} onPress={()=>void answer('keep')}/>
  <View testID="goal-halfway-more" style={{flexDirection:big?'column':'row',gap:space.xs}}>
   <View style={cell}><Action secondary compact label="주 목표 바꾸기" accessibilityLabel="주 목표 일수 바꾸기" disabled={busy} onPress={()=>void answer('week')}/></View>
   <View style={cell}><Action secondary compact label="날짜 다시 정하기" disabled={busy} onPress={()=>void answer('date')}/></View>
  </View>
  {error?<Notice tone="error">{error}</Notice>:null}
 </CardView>;
}

/** A card that fails to draw leaves the goal tab as it was. */
export function GoalHalfwayCard(props:{goal:Goal;today:string}){
 return <FeatureBoundary name="goalHalfway" fallback={null}><Card {...props}/></FeatureBoundary>;
}
