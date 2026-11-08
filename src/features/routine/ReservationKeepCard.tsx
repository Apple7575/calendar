import React from 'react';
import {View} from 'react-native';
import type {ReservationKeep} from '../../lib/reservationKeepRate';
import {space} from '../../theme/tokens';
import {CardView,Copy} from './ui';

const pct=(r:number|null)=>r===null?'—':`${Math.round(r*100)}%`;

/** BL-70: 예약 지킴 카드(최근 4주). 숫자 세 개만: 예약한 비율 · 지킨 비율 · 잘 지키는 시간대. 기기 안 계산, 보상과 무관. */
export function ReservationKeepCard({keep}:{keep:ReservationKeep}){
 const decided=keep.reserved-keep.pending;
 // 결정된 예약이 없으면 지킨 비율이 "—"뿐인 빈 카드가 돼요(Mason 첫인상 ③).
 if(decided===0)return null;
 return <CardView>
  <View testID="reservation-keep" style={{gap:space.xs}}>
   <Copy variant="label">예약 지킴 · 최근 4주</Copy>
   <Copy>{`예약한 비율 ${pct(keep.reservedRate)}`}<Copy muted size={12}>{`  (물어본 ${keep.asked}번 중 ${keep.reserved}번)`}</Copy></Copy>
   <View>
    <Copy>{`지킨 비율 ${pct(keep.keptRate)}`}<Copy muted size={12}>{`  (${decided}번 중 ${keep.keptOnTime}번)`}</Copy></Copy>
    <Copy muted size={12}>예약 10분 전~30분 뒤 시작</Copy>
   </View>
   <Copy>{keep.best?`잘 지키는 시간대 ${keep.best.label}`:'잘 지키는 시간대는 아직 기록이 적어요'}</Copy>
  </View>
 </CardView>;
}
