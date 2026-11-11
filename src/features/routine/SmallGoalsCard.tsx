import React,{useState} from 'react';
import {Pressable,useWindowDimensions,View} from 'react-native';
import {tapSuccess} from '../../lib/haptics';
import type {Goal} from '../../lib/routineGoals';
import type {RoutineData} from '../../lib/routineModel';
import {addSmallGoal,completeSmallGoal,defaultDue,deleteSmallGoal,dueAtFrom,dueParts,editSmallGoal,readSmallGoals,SMALL_GOAL_POLICY,smallGoalNews,smallGoalProgress,smallGoalViews,waiversLeft,wrapsAsKorean,type SmallGoal,type SmallGoalTone,type SmallGoalView} from '../../lib/smallGoals';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {control,space} from '../../theme/tokens';
import {CountUp} from './motion';
import {useRoutine} from './RoutineProvider';
import {SmallGoalDueInput} from './SmallGoalDueInput';
import {Action,CardView,Copy,Field,Icon,Link,Notice,Progress} from './ui';

const PAGE=20;
type Editing={id?:string;title:string;date:string;clock:string};

/** BL-131: 큰 목표 아래 작은 목표. 놓침·면제는 사실 한 줄과 숫자만 보여 준다(danger 색·친구 연출 없음, Diana). */
export function SmallGoalsCard({goal}:{goal:Goal}){
 const {data,update,dayKey,now}=useRoutine(),theme=useTheme(),{colors:c}=theme,role=colorRoles(theme),{fontScale}=useWindowDimensions(),at=now.getTime();
 const views=smallGoalViews(data,goal.id,at),progress=smallGoalProgress(data,goal.id),news=smallGoalNews(data,dayKey,row=>row.goalId===goal.id),finished=!!goal.completedAt;
 const [editing,setEditing]=useState<Editing|null>(null),[selected,setSelected]=useState(''),[deleting,setDeleting]=useState(''),[count,setCount]=useState(PAGE),[titleError,setTitleError]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false),[justEarned,setJustEarned]=useState(0);
 if(finished&&!views.length&&!news.length)return null;
 const blank=():Editing=>({title:'',...defaultDue(at)}),form=editing??(!views.length&&!finished?blank():null);
 const run=async(change:(current:RoutineData)=>RoutineData)=>{
  if(busy)return false;
  setBusy(true);setError('');
  try{await update(change);return true;}
  catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요. 다시 시도해 주세요.');return false;}
  finally{setBusy(false);}
 };
 const save=async()=>{
  if(!form)return;
  if(!form.title.trim()){setTitleError('작은 목표 이름을 적어 주세요.');return;}
  setTitleError('');
  const dueAt=dueAtFrom(form.date,form.clock);
  if(!dueAt){setError('마감 날짜와 시각을 확인해 주세요.');return;}
  const input={title:form.title,dueAt};
  if(await run(current=>form.id?editSmallGoal(current,form.id,input):addSmallGoal(current,goal.id,input)))setEditing(null);
 };
 const toneColor:Record<SmallGoalTone,string>={muted:c.textMuted,warning:role.warning.ink,success:role.success.ink,text:c.text,info:role.info.ink};
 // 방금 받은 분은 메모리에만 둔다. 저장하지 않아서 다시 열면 숫자가 또 올라가지 않는다(Diana).
 const finish=async(row:SmallGoal)=>{
  let minutes=0;
  setJustEarned(0);
  const ok=await run(current=>{const next=completeSmallGoal(current,row.id);minutes=readSmallGoals(next).find(r=>r.id===row.id)?.rewardMinutes??0;return next;});
  if(!ok)return;
  tapSuccess();
  if(minutes)setJustEarned(minutes);
 };
 const firstSoon=views.find(view=>view.status==='soon')?.row.id;
 const line=(view:SmallGoalView)=>{
  const {row,status}=view,open=selected===row.id,canEdit=(status==='open'||status==='soon')&&(row.editCount??0)<SMALL_GOAL_POLICY.freeEdits,mark=status==='soon'?'time-outline':status==='onTime'?'checkmark':null;
  return <View key={row.id} style={{gap:space.xs}}>
   <View style={{flexDirection:fontScale>1.3?'column':'row',alignItems:fontScale>1.3?'stretch':'center',gap:space.sm}}>
    <Pressable accessibilityRole="button" accessibilityLabel={[`${row.title}, ${view.line}`,view.hint].filter(Boolean).join('. ')} accessibilityState={{expanded:open}} onPress={()=>{setSelected(open?'':row.id);setDeleting('');}} style={{flex:fontScale>1.3?undefined:1,minWidth:0,minHeight:control.touch,justifyContent:'center',gap:space.xxs}}>
     <Copy variant="label" korean={wrapsAsKorean(row.title)} muted={status==='onTime'}>{row.title}</Copy>
     <View style={{flexDirection:'row',alignItems:'center',gap:space.xxs}}>
      {mark?<Icon name={mark} size={16} color={toneColor[view.tone]}/>:null}
      <View style={{flexShrink:1}}><Copy variant="body" korean style={{color:toneColor[view.tone]}}>{view.line}</Copy></View>
     </View>
     {view.hint?<Copy variant="caption" korean muted>{view.hint}</Copy>:null}
    </Pressable>
    {view.canComplete?<Action compact secondary={row.id!==firstSoon} label="완료" accessibilityLabel={`${row.title} 완료`} disabled={busy} onPress={()=>void finish(row)}/>:null}
   </View>
   {open?<View style={{flexDirection:fontScale>1.3?'column':'row',alignItems:fontScale>1.3?'stretch':'center',flexWrap:'wrap',gap:space.sm}}>
    {canEdit?<Link muted label="한 번 고치기" onPress={()=>{setEditing({id:row.id,title:row.title,...dueParts(row.dueAt)});setSelected('');}}/>:null}
    <Link muted label="지우기" onPress={()=>setDeleting(row.id)}/>
   </View>:null}
   {deleting===row.id?<Notice tone="warning" actionLabel="지우기" onAction={()=>{void run(current=>deleteSmallGoal(current,row.id)).then(ok=>{if(ok){setDeleting('');setSelected('');}});}}>{status==='open'||status==='soon'?'지워도 마감이 지나면 놓친 것으로 계산해요.':'목록에서 뺄까요? 받은 시간과 줄어든 시간은 그대로예요.'}</Notice>:null}
  </View>;
 };
 return <CardView>
  <View style={{flexDirection:fontScale>1.3?'column':'row',flexWrap:'wrap',justifyContent:'space-between',gap:space.sm}}><Copy variant="section">작은 목표</Copy>{progress.total?<Copy variant="label" muted>{`완료 ${progress.done}/${progress.total}`}</Copy>:null}</View>
  {progress.total?<Progress value={progress.done/progress.total} label={`작은 목표 완료 ${progress.done}개, 전체 ${progress.total}개`}/>:null}
  {news.filter(item=>!justEarned||item.tone!=='success').map(item=><Notice key={item.text} tone={item.tone} korean={wrapsAsKorean(item.text)}>{item.text}</Notice>)}
  {justEarned?<Notice tone="success" korean>기한 안에 끝냈어요. <CountUp value={justEarned} prefix="+" suffix="분" animateInitial delay={150} style={{fontWeight:'800'}}/> 받았어요</Notice>:null}
  <Copy variant="caption" muted>{`이번 주 면제권 ${waiversLeft(data,dayKey)}장`}</Copy>
  {views.length?<View style={{gap:12}}>{views.slice(0,count).map(line)}</View>:null}
  {views.length>count?<Link muted label="더 보기" onPress={()=>setCount(value=>value+PAGE)}/>:null}
  {error?<Notice tone="error">{error}</Notice>:null}
  {form?<View style={{gap:space.sm}}>
   <Field label={form.id?'작은 목표 고치기':'작은 목표'} value={form.title} onChangeText={title=>{setTitleError('');setEditing({...form,title});}} placeholder="예: 1장 5쪽 읽기" maxLength={SMALL_GOAL_POLICY.titleLimit} error={titleError||undefined}/>
   <SmallGoalDueInput date={form.date} clock={form.clock} today={dayKey} onDate={date=>setEditing({...form,date})} onClock={clock=>setEditing({...form,clock})}/>
   <View style={{flexDirection:fontScale>1.3?'column':'row',alignItems:fontScale>1.3?'stretch':'center',flexWrap:'wrap',gap:space.sm}}>
    <Action compact label={form.id?'고치기':'추가'} loading={busy} onPress={()=>void save()}/>
    {editing&&views.length?<Link muted label="취소" onPress={()=>{setEditing(null);setTitleError('');setError('');}}/>:null}
   </View>
  </View>:finished?null:<Link label="작은 목표 추가" onPress={()=>setEditing(blank())}/>}
 </CardView>;
}
