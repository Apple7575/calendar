import React,{useRef,useState} from 'react';
import {TextInput,View} from 'react-native';
import {recallDue,recallPrompt,recallStats} from '../../lib/recall';
import {answerRecall,RECALL_REWARD} from '../../lib/recallReward';
import {RootScreenProps} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Choice,Copy,Link,Page} from './ui';
import {InfoTip} from './InfoTip';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {FeatureBoundary} from './FeatureBoundary';

/**
 * 다시 꺼내기 (BL-24 B). 과목과 날짜만 보고 떠올린 뒤 "보기"로 3줄을 열고, 몇 줄 떠올렸는지 고른다.
 * 떠올리며 쓴 글은 저장하지 않는다(그 자리에서 비교만 한다).
 */
/** 끄기 스위치와 오류 칸막이: 꺼져 있거나 그리다 실패하면 안내 한 줄만 보여 주고, 노트와 다른 기록은 그대로 둔다. */
export function RecallScreen(props:RootScreenProps<'Recall'>){
 const switches=useFeatureSwitches(),back=<Page title="다시 꺼내기" right={<Link label="닫기" onPress={()=>props.navigation.goBack()}/>}><CardView><Copy>꺼내기를 잠시 쉬어요. 쓴 노트는 그대로예요.</Copy></CardView></Page>;
 if(!switches.recall)return back;
 return <FeatureBoundary name="recall" fallback={back}><RecallBody {...props}/></FeatureBoundary>;
}
function RecallBody({navigation}:RootScreenProps<'Recall'>){
 const {data,update}=useRoutine(),{colors:c}=useTheme();
 const [shown,setShown]=useState(false),[draft,setDraft]=useState(''),[error,setError]=useState(''),busy=useRef(false);
 const note=recallDue(data)[0],stats=recallStats(data);
 const close=<Link label="닫기" onPress={()=>navigation.goBack()}/>;
 if(!note)return <Page title="다시 꺼내기" right={close}><CardView><View style={{flexDirection:'row',alignItems:'center',gap:2}}><Copy weight="700">{stats.answeredToday?`오늘 ${stats.answeredToday}개를 꺼냈어요.`:'오늘 꺼낼 것이 없어요.'}</Copy><InfoTip text={['공부를 마칠 때 쓴 3줄이 1·3·7·30일 뒤에 돌아와요.','하루 5개까지예요.']} label="다시 꺼내기 도움말"/></View><Action label="학습으로 돌아가기" onPress={()=>navigation.goBack()}/></CardView></Page>;
 const grade=(recalled:0|1|2|3)=>{
  if(busy.current)return;busy.current=true;setError('');
  void update(s=>answerRecall(s,note.id,recalled)).then(()=>{setShown(false);setDraft('');}).catch(e=>setError(e instanceof Error?e.message:'저장하지 못했어요. 다시 눌러 주세요.')).finally(()=>{busy.current=false;});
 };
 const counts=Array.from({length:note.lines.length+1},(_,i)=>i as 0|1|2|3);
 return <Page title="다시 꺼내기" right={close}>
  <Copy muted size={12}>{`남은 ${stats.due}개 · 오늘 ${stats.answeredToday}/5 · 답하면 +${RECALL_REWARD.answerMinutes}분`}</Copy>
  <CardView>
   <Copy weight="700">{recallPrompt(note)}</Copy>
   <TextInput accessibilityLabel="떠올린 것" value={draft} onChangeText={setDraft} multiline placeholder="떠올린 것 · 쓰지 않아도 돼요(저장 안 함)" placeholderTextColor={c.textMuted} style={{backgroundColor:c.inputBg,color:c.text,borderRadius:16,padding:14,minHeight:90,textAlignVertical:'top'}}/>
   {shown?<View style={{gap:6}}>{note.lines.map((line,i)=><Copy key={i}>{`${i+1}. ${line}`}</Copy>)}</View>:<Action label="보기" onPress={()=>setShown(true)}/>}
  </CardView>
  {shown?<CardView><View style={{flexDirection:'row',alignItems:'center',gap:2}}><Copy weight="700">몇 줄 떠올렸나요?</Copy><InfoTip text={['다 떠올리면 다음 간격으로, 일부만이면 같은 간격으로 나와요.','하나도 못 떠올리면 내일 다시 나와요.']} label="떠올린 줄 도움말"/></View><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{counts.map(n=><Choice key={n} label={`${n}줄`} accessibilityLabel={`${n}줄 떠올렸어요`} selected={false} onPress={()=>grade(n)}/>)}</View></CardView>:null}
  {error?<Copy>{error}</Copy>:null}
 </Page>;
}
