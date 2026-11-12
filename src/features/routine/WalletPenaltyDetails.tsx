import React from 'react';
import type {RoutineData} from '../../lib/routineModel';
import type {ScreenTimeStatus} from '../../lib/screenTime';
import {walletPenaltyDetails} from '../../lib/walletPenaltyDetails';
import {CardView,Copy} from './ui';

/** A read-only history: no ledger entries or receipts are created here. */
export function WalletPenaltyDetails({data,dayKey,native}:{data:RoutineData;dayKey:string;native:ScreenTimeStatus|null}){
 const details=walletPenaltyDetails(data,dayKey,native);
 if(!details.rows.length&&details.nativeMinutes===0&&details.carriedMinutes===0)return null;
 return <CardView>
  <Copy variant="heading">벌점이 생긴 내역</Copy>
  <Copy>{details.nativeMinutes===undefined?'오늘 기기 벌점 합계 확인 중':`오늘 기기 벌점 합계 ${details.nativeMinutes}분`}</Copy>
  {details.rows.map((row,index)=><Copy key={row.kind+':'+row.id+':'+index}>{`${row.kind} · ${row.minutes}분 · ${row.won===null?'금액 미확인':row.won.toLocaleString('ko-KR')+'원'}`}</Copy>)}
  {details.unexplainedMinutes>0?<Copy>{`기기 합계 중 세부 미확인 ${details.unexplainedMinutes}분`}</Copy>:null}
  {details.mismatch&&details.unexplainedMinutes===0?<Copy>{`앱 기록 합계 ${details.recordedMinutes}분과 기기 합계가 달라요. 원인은 아직 확인하지 못했어요.`}</Copy>:null}
  <Copy>{details.carriedMinutes===undefined?'어제에서 넘어온 분은 기기 확인 중':`어제에서 넘어온 벌점 ${details.carriedMinutes}분 · 오늘 벌점과 별도예요`}</Copy>
  <Copy muted size={12}>기록에 저장된 분·원이에요. 이 내역을 열어도 다시 차감하지 않아요.</Copy>
 </CardView>;
}
