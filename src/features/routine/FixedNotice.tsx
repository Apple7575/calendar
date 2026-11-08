import React,{useRef,useState} from 'react';
import {Pressable,View} from 'react-native';
import {fixedNotice,markFixedSeen} from '../../lib/issueFixed';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import type {Word} from '../../lib/routineModel';
import {useTheme} from '../../theme/ThemeContext';
import {FeatureBoundary} from './FeatureBoundary';
import {useRoutine} from './RoutineProvider';
import {Copy} from './ui';

/** 칸 이름(카드 화면에 보이는 말). */
const FIELD_LABEL:Record<string,string>={Word:'단어',Word_Meaning:'뜻',Hint:'힌트',Sentence:'예문',Sentence_Meaning:'예문 번역',Grammar_Note:'학습 메모'};
const short=(s:string)=>s.length>40?s.slice(0,40)+'…':s;

/**
 * "고쳐졌어요" (BL-30). 확인 필요로 표시한 카드에 검수한 고침이 들어오면 바뀐 칸을 보여 준다.
 * always=false(학습 카드)면 아직 안 본 알림만, true(모아둔 단어)면 본 것도 보여 준다.
 * 스위치(새 기능 > 고쳐진 카드 알림)가 꺼져 있거나 그리다 실패하면 아무것도 그리지 않는다.
 */
export function FixedNotice({word,always=false}:{word:Word;always?:boolean}){
 const switches=useFeatureSwitches();
 if(!switches.issueFixed)return null;
 return <FeatureBoundary name="issue-fixed" fallback={null}><FixedNoticeBody word={word} always={always}/></FeatureBoundary>;
}
function FixedNoticeBody({word,always}:{word:Word;always:boolean}){
 const {update}=useRoutine(),{colors:c}=useTheme(),notice=fixedNotice(word),[error,setError]=useState(''),busy=useRef(false);
 if(!notice||(!always&&!notice.unseen))return null;
 const [,m,d]=notice.at.slice(0,10).split('-').map(Number);
 const seen=()=>{if(busy.current)return;busy.current=true;void update(s=>markFixedSeen(s,word.id)).catch(()=>setError('저장하지 못했어요. 다시 눌러 주세요.')).finally(()=>{busy.current=false;});};
 return <View testID="study-fixed-notice" style={{borderRadius:14,paddingHorizontal:14,paddingVertical:10,backgroundColor:c.primarySoft,gap:4}}>
  <Copy size={13} weight="700">{`고쳐졌어요 · ${m}/${d}`}</Copy>
  {notice.report?<Copy muted size={12}>{`원래 신고: ${short(notice.report)}`}</Copy>:null}
  {notice.changes.map(ch=><Copy key={ch.field} muted size={12}>{`${FIELD_LABEL[ch.field]??ch.field}: ${short(ch.from)} → ${short(ch.to)}`}</Copy>)}
  {notice.unseen?<Pressable accessibilityRole="button" accessibilityLabel="고쳐진 것 확인했어요" onPress={e=>{e.stopPropagation();seen();}} style={{minHeight:44,justifyContent:'center'}}><Copy size={12}>확인했어요</Copy></Pressable>:null}
  {error?<Copy muted size={12}>{error}</Copy>:null}
 </View>;
}
