import React,{useState} from 'react';
import {View} from 'react-native';
import {SPEAKING_POLICY,SPEAKING_UNCOUNTED_TEXT,speakingRecords,type SpeakingRecord} from '../../lib/speaking';
import {speakingPace} from '../../lib/speakingReview';
import {speakingTopic} from '../../lib/speakingTopics';
import {SPEAKING_IMPORT_LANGUAGE_NAME,speakingImports,type SpeakingImport} from '../../lib/speakingImport';
import type {RoutineData} from '../../lib/routineModel';
import {CardView,Copy,Link} from './ui';
import {space} from '../../theme/tokens';

/** BL-44: the short Korean line under a Japanese one, small and grey. Nothing for Korean topics and older records. */
const KoLine=({text}:{text?:string})=>text?<View testID="speaking-ko-line"><Copy variant="caption" muted>{text}</Copy></View>:null;

function Row({record:r}:{record:SpeakingRecord}){
 const [open,setOpen]=useState(false),pace=speakingPace(r),minutes=r.minutes??0,credited=r.creditedChars??0;
 const reward=r.status!=='settled'?'아직 마치지 않았어요':credited.toLocaleString('ko-KR')+'자 인정'+(minutes?' · '+minutes+'분 · '+(minutes*SPEAKING_POLICY.wonPerMinute).toLocaleString('ko-KR')+'원':'');
 return <CardView>
  <Copy variant="caption" muted>{r.topicTitle+' · '+reward}</Copy>
  <Copy variant="label">{r.question}</Copy>
  {pace?<View style={{gap:space.xxs}} testID="speaking-pace">
   <View style={{flexDirection:'row',flexWrap:'wrap',columnGap:space.lg,rowGap:space.xxs}}>
    <View><Copy variant="caption" muted>말하기 속도</Copy><Copy variant="label">{'분당 '+pace.perMinute.toLocaleString('ko-KR')+'자'}</Copy></View>
    <View><Copy variant="caption" muted>인식된 군말</Copy><Copy variant="label">{pace.fillers+'번'}</Copy></View>
   </View>
   {pace.top.length?<Copy variant="caption" muted>{pace.top.join(' · ')}</Copy>:null}
   {open?<Copy variant="caption" muted>인식된 글자 수와 녹음 시간으로 계산해요. 쉰 시간도 포함돼요. 음성 인식이 군말을 빼기도 해서 0번이어도 없었다는 뜻은 아니에요.</Copy>:null}
  </View>:null}
  {open?<>
   <Copy variant="caption" muted>내가 말한 내용</Copy><Copy>{r.answer}</Copy>
   {r.feedback?<><Copy variant="caption" muted>잘한 점</Copy><Copy>{r.feedback.good}</Copy><KoLine text={r.feedback.goodKo}/><Copy variant="caption" muted>{speakingTopic(r.topicId)?.missedLabel??'빠뜨린 점'}</Copy><Copy>{r.feedback.missed}</Copy><KoLine text={r.feedback.missedKo}/><Copy variant="caption" muted>되묻는 질문</Copy><Copy>{r.feedback.followUp}</Copy><KoLine text={r.feedback.followUpKo}/></>:null}
   {r.followUpAnswer?<><Copy variant="caption" muted>되묻는 질문에 한 답</Copy><Copy>{r.followUpAnswer}</Copy></>:null}
   {r.uncounted?<Copy variant="caption" muted>{SPEAKING_UNCOUNTED_TEXT[r.uncounted]}</Copy>:null}
  </>:null}
  <Link label={open?'접기':'말한 내용 보기'} onPress={()=>setOpen(v=>!v)}/>
 </CardView>;
}
/** A pasted GPT conversation: only its counts exist, so there is nothing to open. */
function ImportRow({record:r}:{record:SpeakingImport}){
 const credited=r.creditedChars??0,minutes=r.minutes??0;
 return <CardView><Copy variant="caption" muted>{'GPT 대화 · '+SPEAKING_IMPORT_LANGUAGE_NAME[r.language]+' · '+credited.toLocaleString('ko-KR')+'자 인정'+(minutes?' · '+minutes+'분':'')}</Copy></CardView>;
}
/** What was said on a day, by the day it was said. The most recent 100 are kept. */
export function SpeakingDayRecords({data,day}:{data:RoutineData;day:string}){
 const rows=speakingRecords(data).filter(r=>r.day===day);
 const imports=speakingImports(data).filter(r=>r.day===day);
 if(!rows.length&&!imports.length)return null;
 return <>{rows.map(r=><Row key={r.id} record={r}/>)}{imports.map(r=><ImportRow key={r.id} record={r}/>)}</>;
}
