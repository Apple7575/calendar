// 홈 숫자 3개를 누르면 뜨는 요약 시트(BL-20, 결정 #14: "C처럼 바텀시트, 자세히는 A 공통 틀").
// 읽기만 한다. 시간 사용 켜기·지출 기록 같은 바꾸는 행동은 자세히 화면에만 둔다(같은 기능이 두 곳에 생기지 않게).
import React from 'react';
import {getDay} from '../../lib/routineModel';
import {timeWallet} from '../../lib/timeWallet';
import {moneySummary} from '../../lib/moneyRewards';
import {moneyWeek,timeWeek} from '../../lib/metricWeek';
import {useRoutine} from './RoutineProvider';
import {Copy} from './ui';
import {MetricHero,MetricKind,MetricSheet,WeekBars,WeekDots,useMetricLook} from './MetricParts';
import {streakLine,streakSummary} from './StreakDetailScreen';

const won=(n:number)=>`${n.toLocaleString('ko-KR')}원`;

export function HomeMetricSheet({kind,onClose,onDetail}:{kind?:MetricKind;onClose:()=>void;onDetail:(kind:MetricKind)=>void}){
 const look=useMetricLook(kind??'streak');
 return <MetricSheet visible={!!kind} title={look.label} onClose={onClose} onDetail={()=>kind&&onDetail(kind)}>
  {kind==='streak'?<StreakBody/>:kind==='time'?<TimeBody/>:kind==='money'?<MoneyBody/>:null}
 </MetricSheet>;
}

function StreakBody(){
 const {data,dayKey}=useRoutine(),s=streakSummary(data,dayKey);
 return <><MetricHero kind="streak" value={s.streak.current}><Copy muted size={13}>{streakLine(s.streak.todayDone)}</Copy></MetricHero><WeekDots days={s.week}/></>;
}
function TimeBody(){
 const {data,dayKey,native}=useRoutine(),wallet=timeWallet(getDay(data,dayKey),dayKey,native),week=timeWeek(data,dayKey);
 return <><MetricHero kind="time" label="지금 사용 가능" value={wallet.available}><Copy muted size={13}>{`사용 조건 대기 ${wallet.held}분 · ${wallet.connected?'기기 반영 대기':'연결 전 실천 적립'} ${wallet.pending}분`}</Copy>{wallet.held>0?<Copy size={13}>{wallet.reason}</Copy>:null}</MetricHero>
  <WeekBars days={week} title="이번 주 적립" total={`${week.reduce((n,d)=>n+d.value,0)}분`} format={n=>String(n)}/></>;
}
function MoneyBody(){
 const {data,dayKey}=useRoutine(),summary=moneySummary(data),week=moneyWeek(data,dayKey);
 if(!data.money)return <MetricHero kind="money" value={0}><Copy muted size={13}>실천해서 모으는 나의 사용 예산 · 금액을 정하고 시작하면 루틴과 공부에 맞춰 적립해요.</Copy></MetricHero>;
 return <><MetricHero kind="money" value={summary.available}><Copy muted size={13}>{`누적 보상 ${won(summary.earned)} · 사용한 금액 ${won(summary.spent)}`}</Copy>{summary.overspent>0?<Copy size={13}>{`예산보다 ${won(summary.overspent)} 더 사용했어요. 다음 적립으로 채워져요.`}</Copy>:null}</MetricHero>
  <WeekBars days={week} title="이번 주 적립" total={won(week.reduce((n,d)=>n+d.value,0))} format={n=>n.toLocaleString('ko-KR')}/></>;
}
