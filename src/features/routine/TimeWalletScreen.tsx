import React from 'react';
import {View} from 'react-native';
import {RootScreenProps} from '../../navigation/types';
import {getDay,reservationBonus} from '../../lib/routineModel';
import {timeWallet,walletRows,walletShortfall} from '../../lib/timeWallet';
import {timeUseStatus} from '../../lib/timeUseStatus';
import {priorityGate} from '../../lib/priorityPlan';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Page,u} from './ui';
import {MenuRow} from './experience';
import {MetricHero,WeekBars} from './MetricParts';
import {timeWeek} from '../../lib/metricWeek';
import {RewardUseToggle} from './RewardUseToggle';
import {RewardSourcesCard} from './RewardSourcesCard';
import {EmergencyUnlockLink} from './EmergencyUnlockScreen';
import {WalletPenaltyDetails} from './WalletPenaltyDetails';
import {InfoTip} from './InfoTip';
export function TimeWalletScreen({navigation}:RootScreenProps<'TimeWallet'>){
 const {data,dayKey,native}=useRoutine(),day=getDay(data,dayKey),wallet=timeWallet(day,dayKey,native);
 const rows=walletRows(day,native),use=timeUseStatus(wallet,dayKey,native,Date.now(),priorityGate(data,dayKey).blocked);
 const week=timeWeek(data,dayKey),short=walletShortfall(wallet,native);
 const next=new Date();next.setHours(4,0,0,0);if(next.getTime()<=Date.now())next.setDate(next.getDate()+1);
 // 공통 틀(BL-20, 결정 #14): ← 하나 · 큰 숫자 → 이번 주 → 내역 → 관련 설정. 줄 이름·계산은 그대로다.
 return <Page title="시간 보관함">
  <MetricHero kind="time" label="남은 총 시간" value={wallet.balance}>
   <Copy muted size={13}>{use.access}</Copy>
   {short.hero?<Copy size={13}>{short.hero}</Copy>:null}
   <View style={u.between}><View style={[u.row,{gap:2}]}><Copy muted>지금 바로 사용 가능</Copy><InfoTip text="시간 사용 설정을 켜도 입장 체크 전이거나 다른 잠금이 남으면 앱은 열리지 않아요." label="바로 사용 도움말" style={{marginVertical:-6}}/></View><Copy>{wallet.available}분</Copy></View>
   {use.gateActive?<View style={u.between}><Copy muted>이번 입장권 남은 시간</Copy><Copy>{use.passLeft}분</Copy></View>:null}
   <View style={u.between}><Copy muted>사용 조건 대기</Copy><Copy>{wallet.held}분</Copy></View><View style={u.between}><Copy muted>{wallet.connected?'기기 반영 대기':'연결 전 실천 적립'}</Copy><Copy>{wallet.pending}분</Copy></View>
   {!day.paid.morning?<Action label="아침 루틴 하러 가기" onPress={()=>navigation.navigate('GuidedRoutine',{slot:'morning'})}/>:null}
  </MetricHero>
  <RewardUseToggle onConnect={()=>navigation.navigate('RoutineScreenTime')}/>
  <WalletPenaltyDetails data={data} dayKey={dayKey} native={native}/>
  <WeekBars days={week} title="이번 주 적립" total={`${week.reduce((n,d)=>n+d.value,0)}분`} format={n=>String(n)}/>
  <CardView><Copy size={19} weight="800">오늘의 적립 내역</Copy>{rows.filter(([,amount])=>amount!==0).map(([title,amount])=><View key={title} style={u.between}><Copy>{title}</Copy><Copy weight="700">{amount>0?'+':''}{amount}분</Copy></View>)}{!wallet.localEarned?<Copy muted>아직 적립한 시간이 없어요. 기본 이용 시간은 0분이에요.</Copy>:null}<View style={u.between}><Copy weight="700">실천으로 모은 합계</Copy><Copy weight="800">{wallet.localEarned}분</Copy></View></CardView>
  <CardView><View style={[u.row,{gap:2}]}><Copy weight="700">기기에 반영된 잔액</Copy><InfoTip text={['모든 제한 앱이 이 잔액을 함께 써요.','초기화되면 잔여 시간만 0분이 돼요. 학습 진도와 과거 기록은 남아요.']} label="기기 잔액 도움말" style={{marginVertical:-6}}/></View><Copy muted>{short.formula}</Copy>{short.lines.map(line=><Copy key={line} size={13}>{line}</Copy>)}<Copy muted size={12}>개별 앱별 사용 기록은 수집하지 않아요.</Copy><Copy size={13}>다음 초기화: {next.toLocaleString('ko-KR')}</Copy></CardView>
  <CardView style={{paddingVertical:0}}>
   <MenuRow icon="shield-checkmark-outline" title="제한 앱·권한 확인" subtitle={native?.authorized?`앱 ${native.selectedApps} · 카테고리 ${native.selectedCategories} · 웹 ${native.selectedWebsites}`:'권한이 연결되지 않았어요. 실제 차단 상태가 아니에요.'} onPress={()=>navigation.navigate('RoutineScreenTime')}/>
   <MenuRow title="돈 보상 지갑" subtitle="실천으로 적립 · 쓴 금액 차감" icon="wallet-outline" onPress={()=>navigation.navigate('MoneyWallet')}/>
  </CardView>
  <EmergencyUnlockLink onPress={()=>navigation.navigate('EmergencyUnlock')}/>
  <RewardSourcesCard/>
 </Page>;
}


