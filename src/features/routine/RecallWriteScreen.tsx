import React,{useEffect,useRef,useState} from 'react';
import {TextInput,View} from 'react-native';
import {RECALL_REWARD,skipRecallWrite,writeRecall} from '../../lib/recallReward';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {RootScreenProps} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {FeatureBoundary} from './FeatureBoundary';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Link,Page} from './ui';
import {InfoTip} from './InfoTip';

/**
 * 3줄 꺼내기 A (BL-24 A, 결정 #22·#23). 공부를 마친 직후, 예약 질문 전에 한 번 열린다.
 * 타이머·필기 사진·책 메모를 보여 주지 않는다. 언제든 건너뛸 수 있고, 저장·건너뛰기 뒤에는 예약 질문으로 간다.
 * 끄기 스위치가 꺼져 있거나 그리다 실패하면 바로 예약 질문으로 간다(마친 공부와 보상은 이미 저장돼 있다).
 */
export function RecallWriteScreen(props:RootScreenProps<'RecallWrite'>){
 const switches=useFeatureSwitches(),next=<ToNextStudy {...props}/>;
 if(!switches.recall)return next;
 return <FeatureBoundary name="recall-write" fallback={next}><RecallWriteBody {...props}/></FeatureBoundary>;
}
function ToNextStudy({navigation,route}:RootScreenProps<'RecallWrite'>){
 useEffect(()=>{navigation.replace('NextStudy',{id:route.params.askId});},[navigation,route.params.askId]);
 return null;
}
function RecallWriteBody({navigation,route}:RootScreenProps<'RecallWrite'>){
 const {data,update}=useRoutine(),{colors:c}=useTheme(),{askId,subject}=route.params;
 const [lines,setLines]=useState(['','','']),[error,setError]=useState(''),busy=useRef(false);
 const first=!(data.recallNotes??[]).length,filled=lines.map(l=>l.trim()).filter(Boolean);
 const full=filled.length===3&&filled.every(l=>[...l].length>=RECALL_REWARD.minLine)&&new Set(filled).size===3;
 const go=()=>navigation.replace('NextStudy',{id:askId});
 const run=(fn:Parameters<typeof update>[0])=>{if(busy.current)return;busy.current=true;setError('');void update(fn).then(go).catch(e=>setError(e instanceof Error?e.message:'저장하지 못했어요. 다시 눌러 주세요.')).finally(()=>{busy.current=false;});};
 const save=()=>run(s=>writeRecall(s,{askId,lines,now:new Date()})); // the same study is saved and paid once
 const skip=()=>run(s=>skipRecallWrite(s,askId));
 return <Page title="3줄 꺼내기" right={<Link label="오늘은 건너뛰기" onPress={skip}/>}>
  <CardView>
   <View style={{flexDirection:'row',alignItems:'center',gap:2}}><View style={{flexShrink:1}}><Copy weight="700">{`${subject} · 책을 덮고, 오늘 배운 것 3줄`}</Copy></View>{first?<InfoTip text={['보지 않고 떠올리면 오래 남아요.','1·3·7·30일 뒤 다시 물어봐요.']} label="3줄 꺼내기 도움말"/>:null}</View>
   {lines.map((line,i)=><TextInput key={i} accessibilityLabel={`배운 것 ${i+1}`} value={line} onChangeText={v=>setLines(ls=>ls.map((l,j)=>j===i?v:l))} maxLength={200} placeholder={`${i+1}.`} placeholderTextColor={c.textMuted} style={{backgroundColor:c.inputBg,color:c.text,borderRadius:14,padding:14}}/>)}
   <Copy muted size={12}>{full?`3줄을 다 쓰면 +${RECALL_REWARD.writeMinutes}분 · 하루 ${RECALL_REWARD.writesPerDay}번까지`:`한 줄 ${RECALL_REWARD.minLine}자 이상, 서로 다른 3줄이면 +${RECALL_REWARD.writeMinutes}분이에요. 1~2줄도 저장돼요.`}</Copy>
   <Action label={full?`저장 · +${RECALL_REWARD.writeMinutes}분`:'저장'} disabled={!filled.length} onPress={save}/>
  </CardView>
  {error?<Copy>{error}</Copy>:null}
 </Page>;
}
