import React from 'react';
import {View} from 'react-native';
import type {RoutineData} from '../../lib/routineModel';
import type {ScreenTimeStatus} from '../../lib/screenTime';
import {dayLabel,pastPenaltyDays,walletPenaltyDetails} from '../../lib/walletPenaltyDetails';
import {CardView,Copy} from './ui';

type Details=ReturnType<typeof walletPenaltyDetails>;type Carry=NonNullable<Details['carry']>;type Row=Details['rows'][number];
const money=(won:number|null)=>won===null?'금액 미확인':won?`${won.toLocaleString('ko-KR')}원`:'0원';
/** One penalty: time, kind, minutes, money, and what caused it. */
function PenaltyLine({row}:{row:Row}){
 return <View style={{gap:1}}>
  <Copy>{`${row.at?row.at+' · ':''}${row.kind} −${row.minutes}분 · ${money(row.won)}`}</Copy>
  <Copy muted size={12}>{row.why}</Copy>
 </View>;
}
/** What the day could not cover moves on, up to 60 minutes. From NO_USE_DEBT_SINCE use counts only up to the balance,
 * so a shortfall comes from penalties, the earlier carry or in-app video; earlier carries are shown as charged. */
export function carryText(c:Carry,today:string){
 const from=dayLabel(c.from,today),parts=[`벌점 ${c.penalty}분`,...(c.before?[`그 전날에서 넘어온 ${c.before}분`]:[]),`쓴 시간 ${c.used}분`,...(c.video>0?[`앱 안 영상 ${c.video}분`]:[])];
 const sum=`${from} ${parts.join(' + ')} − 모은 시간 ${c.earned}분 = ${c.raw}분${c.capped?' (최대 60분까지만 넘어와요)':''}`;
 if(c.rule==='old')return c.penalty===0?[sum,'벌점은 없었어요. 모은 시간보다 더 써서 모자란 만큼이 넘어왔어요.']:[sum];
 const lines=[sum,...(c.usedOver>0?[`잔액을 넘긴 사용 ${c.usedOver}분은 다음 날로 넘기지 않아요.`]:[])];
 return c.penalty===0?[...lines,'벌점은 없었어요. 넘어온 시간·앱 안 영상을 모은 시간으로 다 채우지 못한 만큼이 넘어왔어요.']:lines;
}
/** A read-only history: no ledger entries or receipts are created here. */
export function WalletPenaltyDetails({data,dayKey,native,todayInTimeline=false}:{data:RoutineData;dayKey:string;native:ScreenTimeStatus|null;/** 11/19 B안: 오늘 벌점 줄은 위 '오늘' 목록에 이미 있어 여기서는 넘어온 까닭·차이만 둔다. */todayInTimeline?:boolean}){
 const details=walletPenaltyDetails(data,dayKey,native),past=pastPenaltyDays(data,dayKey);
 const today=details.previousEmergencyMinutes>0||(todayInTimeline?!!details.carriedMinutes||(details.mismatch&&details.unexplainedMinutes===0):details.rows.length>0||!!details.nativeMinutes||!!details.carriedMinutes);
 if(!today&&!past.length)return null;
 const c=details.carry;
 return <CardView>
  <Copy variant="heading">벌점·넘어온 시간 기록</Copy>
  {today?<View style={{gap:8}}>
   <Copy weight="700">오늘</Copy>
   {todayInTimeline?null:<Copy>{details.nativeMinutes===undefined?'오늘 기기 벌점 합계 확인 중':`오늘 기기 벌점 합계 ${details.nativeMinutes}분`}</Copy>}
   {todayInTimeline?null:details.rows.map((row,index)=><PenaltyLine key={row.kind+':'+row.id+':'+index} row={row}/>)}
   {!todayInTimeline&&details.unexplainedMinutes>0?<Copy>{`기기 합계 중 세부 미확인 ${details.unexplainedMinutes}분`}</Copy>:null}
   {details.mismatch&&details.unexplainedMinutes===0?<Copy>{`앱 기록 합계 ${details.recordedMinutes}분과 기기 합계가 달라요. 원인은 아직 확인하지 못했어요.`}</Copy>:null}
   {details.carriedMinutes===undefined?<Copy>어제에서 넘어온 분은 기기 확인 중</Copy>:details.carriedMinutes>0||details.previousEmergencyMinutes>0?<View style={{gap:1}}>
    <Copy>{details.previousEmergencyMinutes>0?`어제 긴급 해제 벌점 ${details.previousEmergencyMinutes}분 · 오늘로 넘어온 부족분 ${details.carriedMinutes}분`:`어제에서 넘어온 부족분 ${details.carriedMinutes}분 · 오늘 벌점과 별도예요`}</Copy>
    {c?carryText(c,dayKey).map(line=><Copy key={line} muted size={12}>{line}</Copy>):<Copy muted size={12}>어제 쓴 시간 기록이 없어 부족분을 다시 계산하지 못했어요.</Copy>}
    {c&&c.carried!==details.carriedMinutes?<Copy muted size={12}>{`폰 계산은 ${details.carriedMinutes}분, 앱 기록으로 다시 계산하면 ${c.carried}분이에요. 원인은 아직 확인하지 못했어요.`}</Copy>:null}
   </View>:null}
  </View>:null}
  {past.length?<View style={{gap:10,marginTop:today?6:0}}>
   <Copy weight="700">지난 14일</Copy>
   {past.map(d=><View key={d.day} style={{gap:4}}>
    <Copy weight="700" size={14}>{`${dayLabel(d.day,dayKey)}${d.rows.length?` · 벌점 ${d.minutes}분${d.won?` · ${d.won.toLocaleString('ko-KR')}원`:''}`:''}`}</Copy>
    {d.rows.map((row,index)=><PenaltyLine key={row.kind+':'+row.id+':'+index} row={row}/>)}
    {d.carry?<View style={{gap:1}}><Copy size={13}>{`넘어온 부족분 ${d.carry.carried}분`}</Copy>{carryText(d.carry,dayKey).map(line=><Copy key={line} muted size={12}>{line}</Copy>)}</View>:null}
   </View>)}
  </View>:null}
  <Copy muted size={12}>기록에 저장된 분·원이에요. 이 내역을 열어도 다시 차감하지 않아요.</Copy>
 </CardView>;
}
