import React from 'react';
import {Text,View} from 'react-native';
import {durationLabel} from '../../lib/dailyTimeline';
import type {GoalWrapUp} from '../../lib/goalWrap';
import {readableGoalDate} from '../../lib/primaryGoal';
import {useTheme} from '../../theme/ThemeContext';
import {koreanTitle,space} from '../../theme/tokens';
import {FeatureBoundary} from './FeatureBoundary';
import {Action,CardView,Copy,Link,u} from './ui';

function Fact({label,value}:{label:string;value:string}){
 return <View style={[u.between,{gap:space.sm}]}><Copy muted>{label}</Copy><View style={{flexShrink:1}}><Copy variant="label">{value}</Copy></View></View>;
}

/** 끝맺음 한 장의 숫자(BL-36). 읽기만 한다. */
function GoalWrapCard({title,wrap}:{title:string;wrap:GoalWrapUp}){
 const theme=useTheme();
 return <CardView>
  <Copy variant="label" muted>{wrap.finished?'끝맺은 목표':'끝맺기 전에 한 번 돌아봐요'}</Copy>
  <Text {...koreanTitle.props} accessibilityRole="header" style={[koreanTitle.style,{color:theme.colors.text,fontSize:22,lineHeight:30,fontWeight:'800'}]}>{title}</Text>
  <Copy muted>{`${readableGoalDate(wrap.startedOn)} ~ ${readableGoalDate(wrap.endedOn)} · ${wrap.days}일`}</Copy>
  <Fact label="공부한 날" value={`${wrap.studiedDays}일`}/>
  <Fact label="총 공부 시간" value={durationLabel(wrap.totalSeconds)}/>
  {wrap.bestWeek?<Fact label="가장 많이 한 주" value={`${readableGoalDate(wrap.bestWeek.weekKey)} 주 · ${durationLabel(wrap.bestWeek.seconds)}`}/>:null}
  {wrap.why?<View style={{gap:space.xxs,marginTop:space.xs}}><Copy variant="caption" muted>처음 적은 이유</Copy><Copy>{wrap.why}</Copy></View>:null}
 </CardView>;
}

/**
 * 끝맺음 한 장과 그다음 선택. 끝내기 전: 끝맺기(기존 completeGoal) · 날짜 다시 정하기(기존 고치기) · 닫기.
 * 끝낸 뒤: 같은 카드를 읽기 전용으로, 다음 목표로 이어 가기. 카드가 그리다 실패해도 버튼은 남는다(칸막이 밖).
 */
export function GoalWrapStep({title,wrap,busy=false,onFinish,onRedate,onClose,onNext}:{title:string;wrap:GoalWrapUp;busy?:boolean;onFinish?:()=>void;onRedate?:()=>void;onClose?:()=>void;onNext?:()=>void}){
 return <View testID="goal-wrap" style={{gap:space.sm}}>
  <FeatureBoundary name="goalWrap" fallback={null}><GoalWrapCard title={title} wrap={wrap}/></FeatureBoundary>
  {wrap.finished?(onNext?<Action secondary label="다음 목표로 이어 가기" onPress={onNext}/>:null):<>
   {onFinish?<Action label="끝맺기" loading={busy} onPress={onFinish}/>:null}
   {onRedate?<Action secondary label="날짜 다시 정하기" onPress={onRedate}/>:null}
   {onClose?<Link muted label="닫기" onPress={onClose}/>:null}
  </>}
 </View>;
}
