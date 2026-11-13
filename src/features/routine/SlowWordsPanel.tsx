import React,{useMemo,useState} from 'react';
import {View} from 'react-native';
import type {RoutineData} from '../../lib/routineModel';
import {slowWords} from '../../lib/slowWords';
import {CardView,Copy,Link} from './ui';

const PAGE_SIZE=20;
/** Plain text preview has no StudyCard menu, audio fetch or grading controls. */
export function SlowWordsPanel({data}:{data:RoutineData}){
 const {rows,eligibleDecks}=useMemo(()=>slowWords(data),[data]);
 const [visible,setVisible]=useState(PAGE_SIZE);
 const [opened,setOpened]=useState<string|null>(null);
 return <View style={{gap:12}}>
  <Copy muted size={13}>마지막 복습에서 좋음·쉬움을 고른 단어 중, 같은 단어장 평균보다 2배 이상 걸린 단어예요. 정답 복습 기록이 5건 이상인 단어장만 비교해요.</Copy>
  <Copy muted size={13}>여기서는 보기만 해요. 복습 일정과 보상은 그대로예요.</Copy>
  {rows.length?<Copy size={13}>모두 {rows.length}개 · 평균보다 오래 걸린 순서</Copy>:<CardView><Copy muted>{eligibleDecks?'지금 기준에 맞는 단어가 없어요. 마지막 복습이 빨라지거나 다시·어려움을 고르면 이 모음에서 빠져요.':'비교할 복습 기록이 아직 부족해요. 한 단어장에 시간이 남은 좋음·쉬움 복습이 5건 쌓이면 모아드려요.'}</Copy></CardView>}
  {rows.slice(0,visible).map(row=><CardView key={row.word.id}>
   <Copy weight="700" size={23}>{row.word.front}</Copy>
   <Copy muted size={13}>{data.decks.find(d=>d.id===row.word.deckId)?.name} · {row.seconds.toFixed(1)}초 · 평균 {row.averageSeconds.toFixed(1)}초 ({row.samples}건)</Copy>
   {opened===row.word.id?<View style={{gap:6}}>
    {row.word.fields?.Word_Reading?<Copy>{row.word.fields.Word_Reading}</Copy>:null}
    <Copy>{row.word.back}</Copy>
    {row.word.fields?.Sentence?<Copy>{row.word.fields.Sentence}</Copy>:null}
    {row.word.fields?.Sentence_Meaning?<Copy muted>{row.word.fields.Sentence_Meaning}</Copy>:null}
   </View>:null}
   <Link label={opened===row.word.id?'뜻 접기':`${row.word.front} 뜻 보기`} onPress={()=>setOpened(opened===row.word.id?null:row.word.id)}/>
  </CardView>)}
  {visible<rows.length?<Link label={`20개 더 보기 · ${rows.length-visible}개 남음`} onPress={()=>setVisible(n=>n+PAGE_SIZE)}/>:null}
 </View>;
}
