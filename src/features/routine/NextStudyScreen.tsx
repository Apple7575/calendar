import React,{useState} from 'react';
import {View} from 'react-native';
import {answerNextStudy,dismissNextStudy,nextStudyOptions,RESERVATION_POLICY,studyReservations} from '../../lib/studyReservation';
import type {NextStudyChoice} from '../../lib/studyReservation';
import {lastFourWeeks,recommendedChoice,type ReservationKeep} from '../../lib/reservationKeepRate';
import {RootScreenProps} from '../../navigation/types';
import {space} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Link,Notice,Page} from './ui';

const clock=(at:number)=>{const d=new Date(at);return `${d.getHours()}:${String(d.getMinutes()).padStart(2,'0')}`};
const pct=(r:number|null)=>r===null?'—':`${Math.round(r*100)}%`;

/** BL-70: 예약 지킴 카드(최근 4주). 숫자 세 개만: 예약한 비율 · 지킨 비율 · 잘 지키는 시간대. 기기 안 계산, 보상과 무관. */
export function ReservationKeepCard({keep}:{keep:ReservationKeep}){
 const decided=keep.reserved-keep.pending;
 return <CardView>
  <View testID="reservation-keep" style={{gap:space.xs}}>
   <Copy variant="label">예약 지킴 · 최근 4주</Copy>
   <Copy>{`예약한 비율 ${pct(keep.reservedRate)}`}<Copy muted size={12}>{`  (물은 ${keep.asked}번 중 ${keep.reserved}번)`}</Copy></Copy>
   <Copy>{`지킨 비율 ${pct(keep.keptRate)}`}<Copy muted size={12}>{`  (${decided}번 중 ${keep.keptOnTime}번, 예약 10분 전~30분 뒤 시작)`}</Copy></Copy>
   <Copy>{keep.best?`잘 지키는 시간대 ${keep.best.label}`:'잘 지키는 시간대는 아직 기록이 적어요'}</Copy>
  </View>
 </CardView>;
}

/** 마칠 때 한 번 묻는다: 다음 공부는 언제? (S1-10) 고르면 그 시각에 알림이 한 번 온다. 보상·벌점은 없다. */
export function NextStudyScreen({navigation,route}:RootScreenProps<'NextStudy'>){
 const {data,update}=useRoutine(),[busy,setBusy]=useState(false),[error,setError]=useState(''),now=Date.now();
 const ask=studyReservations(data).find(r=>r.id===route.params.id),raw=nextStudyOptions(data,now);
 // BL-70 A안(Felix): 잘 지키는 시간대에 드는 보기를 맨 위 큰 버튼으로, "잘 지키는 시간" 표시. 다른 보기를 눌러도 그대로 따른다.
 const keep=lastFourWeeks(data,now),best=recommendedChoice(raw,keep);
 const options=best?[...raw.filter(o=>o.choice===best),...raw.filter(o=>o.choice!==best)]:raw;
 const close=()=>navigation.goBack();
 const choose=async(choice:NextStudyChoice)=>{
  if(busy||!ask)return;setBusy(true);setError('');
  try{await update(s=>answerNextStudy(s,ask.id,choice,Date.now()));close();}
  catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요. 다시 골라 주세요.');setBusy(false);}
 };
 return <Page title="다음 공부" right={<Link label="닫기" onPress={()=>{if(ask&&ask.choice===undefined)void update(s=>dismissNextStudy(s,ask.id,Date.now())).catch(()=>{});close();}}/>}>
  <CardView>
   <View testID="next-study" style={{gap:space.sm}}>
    <Copy variant="section">다음 공부는 언제 할까요?</Copy>
    {ask?<Copy muted>{`${ask.subject} · 고른 시각에 알림이 한 번 와요. 누르면 2분 타이머가 바로 열려요.`}</Copy>:null}
    {options.length===1?<Notice>{`오늘 알림 ${RESERVATION_POLICY.remindersPerDay}번을 다 썼어요.`}</Notice>:null}
    {ask&&ask.choice===undefined?options.map(o=><Action key={o.choice} secondary={best?o.choice!==best:o.choice==='none'} disabled={busy} label={(o.at?`${o.label} · ${clock(o.at)}`:o.label)+(o.choice===best?' · 잘 지키는 시간':'')} onPress={()=>void choose(o.choice)}/>):<Copy muted>이미 골랐어요.</Copy>}
    <Copy muted size={12}>{`예약을 지키지 못해도 벌점은 없어요. 알림은 하루 ${RESERVATION_POLICY.remindersPerDay}번까지예요.`}</Copy>
   </View>
  </CardView>
  {error?<Notice tone="error">{error}</Notice>:null}
  {keep.asked?<ReservationKeepCard keep={keep}/>:null}
 </Page>;
}
