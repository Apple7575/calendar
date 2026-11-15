import React,{useMemo} from 'react';
import {Pressable,View} from 'react-native';
import {questionKey,questionList,type ArchiveQuestion} from '../../lib/speakingArchive';
import {archiveBroken,useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {RootScreenProps} from '../../navigation/types';
import {control,space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {CardView,Copy,Icon,Link,LoadingState,Notice,Page} from './ui';

/** The "…" in a header. */
export function MoreButton({label,onPress}:{label:string;onPress:()=>void}){
 const {colors:c}=useTheme();
 return <Pressable testID={label} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} hitSlop={4}
  style={({pressed})=>({width:control.touch,height:control.touch,alignItems:'center',justifyContent:'center',opacity:pressed?.6:1})}>
  <Icon name="ellipsis-horizontal" size={22} color={c.text}/>
 </Pressable>;
}

function QuestionRow({q,count,last,onPress}:{q:ArchiveQuestion;count:number;last:string;onPress:()=>void}){
 const {colors:c}=useTheme();
 return <Pressable testID={'question-row:'+q.key} accessibilityRole="button" accessibilityLabel={q.question} onPress={onPress}
  style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:space.sm,minHeight:control.large,paddingVertical:space.sm,opacity:pressed?.6:1})}>
  <View style={{flex:1,minWidth:0,gap:2}}>
   <Copy variant="label" numberOfLines={2}>{q.question}</Copy>
   <Copy variant="caption" muted>{q.topicTitle+' · '+count+'회 · '+last}</Copy>
  </View>
  <Icon name="chevron-forward" size={18} color={c.textMuted}/>
 </Pressable>;
}

/** Every question answered, newest first, with the ones due today and the marked ones on top. */
export function SpeakingHistoryScreen({navigation}:RootScreenProps<'SpeakingHistory'>){
 const {dayKey}=useRoutine(),{archive,ready}=useSpeakingArchive();
 const {list,stats}=useMemo(()=>{
  const stats:Record<string,{count:number;last:string}>={};
  for(const t of archive.attempts){const k=questionKey(t.topicId,t.question),s=stats[k]??(stats[k]={count:0,last:''});s.count++;if(t.day>s.last)s.last=t.day;}
  return {list:questionList(archive,dayKey),stats};
 },[archive,dayKey]);
 const right=<View style={{flexDirection:'row',alignItems:'center'}}><MoreButton label="말하기 설정" onPress={()=>navigation.navigate('SpeakingSettings')}/><Link label="닫기" onPress={()=>navigation.goBack()}/></View>;
 const section=(title:string,rows:ArchiveQuestion[],hint?:string)=>rows.length?<CardView>
  <Copy variant="section">{title}</Copy>
  {hint?<Copy variant="caption" muted>{hint}</Copy>:null}
  <View>{rows.map(q=><QuestionRow key={q.key} q={q} count={stats[q.key]?.count??0} last={stats[q.key]?.last??''} onPress={()=>navigation.navigate('SpeakingQuestion',{key:q.key})}/>)}</View>
 </CardView>:null;
 const empty=!list.due.length&&!list.marked.length&&!list.rest.length;
 return <Page title="내 질문 기록" right={right}>
  {!ready?<LoadingState label="기록을 여는 중이에요"/>:<>
   {archiveBroken()?<Notice tone="warning">기록 파일을 읽지 못해 빈 목록으로 열었어요. 설정에서 확인해 주세요.</Notice>:null}
   {empty?<CardView><Copy>아직 답한 질문이 없어요. 말하기를 마치면 여기에 모여요.</Copy></CardView>:null}
   {section('오늘 다시 답해 볼 질문',list.due,'다시 연습하기로 한 질문이에요.')}
   {section('다시 연습할 질문',list.marked)}
   {section(list.due.length||list.marked.length?'다른 질문':'답한 질문',list.rest)}
  </>}
 </Page>;
}
