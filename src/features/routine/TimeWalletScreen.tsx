import React,{useState} from 'react';
import {Platform,Pressable,Text,View} from 'react-native';
import {RootScreenProps} from '../../navigation/types';
import {getDay} from '../../lib/routineModel';
import {timeUseStatus} from '../../lib/timeUseStatus';
import {priorityGate} from '../../lib/priorityPlan';
import {walletTimeline,signedMinutes,type TimelineEvent} from '../../lib/walletTimeline';
import {emergencyBlock,emergencyPrice,EMERGENCY_POLICY} from '../../lib/emergencyUnlock';
import {GATE_ENABLED} from '../../lib/useGate';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Page,u} from './ui';
import {MenuRow} from './experience';
import {WeekBars} from './MetricParts';
import {timeWeek} from '../../lib/metricWeek';
import {RewardUseToggle} from './RewardUseToggle';
import {RewardSourcesCard} from './RewardSourcesCard';
import {WalletPenaltyDetails} from './WalletPenaltyDetails';
import {InfoTip} from './InfoTip';

/** 11/19 B안 '오늘 있었던 일 순서대로'(대표님 선택). 계산·규칙은 그대로이고 보여 주는 순서만 바꿨다:
 * 큰 숫자(부족하면 음수) + 시간 사용 스위치 → 오늘 +/− 목록 → 긴급 해제 줄 → 자세히(나머지). */
export function TimeWalletScreen({navigation}:RootScreenProps<'TimeWallet'>){
 const {data,dayKey,native}=useRoutine(),day=getDay(data,dayKey),theme=useTheme(),roles=colorRoles(theme),c=theme.colors;
 const line=walletTimeline(data,dayKey,native),wallet=line.wallet;
 const use=timeUseStatus(wallet,dayKey,native,Date.now(),priorityGate(data,dayKey).blocked);
 const [open,setOpen]=useState(false);
 const negative=line.remaining<0;
 const tone=(e:TimelineEvent)=>e.kind==='plus'?roles.success.ink:e.kind==='minus'?roles.danger.ink:c.text;
 return <Page title="시간 보관함">
  <CardView style={{gap:6}}>
   <View style={[u.between,{alignItems:'flex-end',gap:10}]}>
    <View style={{flex:1,minWidth:0}}>
     <Copy muted size={13} weight="700">남은 시간</Copy>
     <Text testID="wallet-remaining" accessibilityRole="header" accessibilityLabel={negative?`남은 시간 ${-line.remaining}분 부족`:`남은 시간 ${line.remaining}분`} style={{color:negative?roles.danger.ink:c.text,fontSize:40,lineHeight:46,fontWeight:'800',letterSpacing:-1}}>{negative?`−${-line.remaining}`:line.remaining.toLocaleString('ko-KR')}<Text style={{fontSize:20,fontWeight:'700'}}> 분</Text></Text>
    </View>
    <RewardUseToggle switchOnly onConnect={()=>navigation.navigate('RoutineScreenTime')}/>
   </View>
   {line.why?<Copy size={13} style={{color:roles.danger.ink}}>{line.why}</Copy>:null}
   <Copy muted size={13}>{use.access}</Copy>
   {!day.paid.morning?<Action label="아침 루틴 하러 가기" onPress={()=>navigation.navigate('GuidedRoutine',{slot:'morning'})}/>:null}
  </CardView>
  <CardView style={{gap:4}}>
   <Copy muted size={13} weight="700">오늘</Copy>
   {line.events.length?line.events.map(e=><View key={e.key} accessible accessibilityLabel={`${e.at??'오늘'} ${e.name} ${e.kind==='plus'?'더하기':'빼기'} ${Math.abs(e.minutes)}분`} style={[u.between,{gap:10,minHeight:30}]}>
    <Copy muted size={12} style={{width:40}}>{e.at??'오늘'}</Copy>
    <Copy size={14} style={{flex:1}}>{e.name}</Copy>
    <Copy size={14} weight="800" style={{color:tone(e)}}>{signedMinutes(e.minutes)}</Copy>
   </View>):<Copy muted>아직 오늘 있었던 일이 없어요. 기본 이용 시간은 0분이에요.</Copy>}
   {line.hasUntimed?<Copy muted size={12}>시각이 저장되지 않는 적립은 '오늘'로 보여요.</Copy>:null}
   <View style={[u.between,{marginTop:4,paddingTop:8,borderTopWidth:1,borderColor:c.border}]} accessible accessibilityLabel={`받음 ${line.received}분, 빠짐 ${line.deducted}분, 씀 ${line.used}분, 합계 ${line.net}분`}>
    <Copy size={13}>{`받음 ${line.received} · 빠짐 ${line.deducted} · 씀 ${line.used}`}</Copy>
    <Copy weight="800" style={line.net<0?{color:roles.danger.ink}:undefined}>{line.net<0?`−${-line.net}분`:`${line.net}분`}</Copy>
   </View>
   {line.note?<Copy muted size={12}>{line.note}</Copy>:null}
  </CardView>
  <EmergencyRow onOpen={()=>navigation.navigate('EmergencyUnlock')}/>
  <Pressable testID="wallet-more" accessibilityRole="button" accessibilityLabel="자세히" accessibilityState={{expanded:open}} onPress={()=>setOpen(v=>!v)} style={({pressed})=>({minHeight:44,justifyContent:'center',paddingHorizontal:4,opacity:pressed?.6:1})}>
   <Copy muted weight="700">{open?'자세히 닫기 ▴':'자세히 ▾'}</Copy>
  </Pressable>
  {open?<WalletMore navigation={navigation}/>:null}
 </Page>;
}

/** 긴급 해제는 늘 보이게(11/19). 밤 9시~새벽 4시 30분에만 열리고, 그 밖에는 언제 쓸 수 있는지와 값을 알려 준다. */
export function EmergencyRow({onOpen}:{onOpen:()=>void}){
 const {data,native}=useRoutine(),theme=useTheme(),roles=colorRoles(theme),c=theme.colors;
 const block=emergencyBlock(data,native?.emergencyUntil),price=emergencyPrice(data),connected=Platform.OS==='web'||(!!native?.enabled&&!!native.rewardMode);
 const cost=`${EMERGENCY_POLICY.minutes}분 · 벌점 ${price.minutes}분${price.won?` · ${price.won.toLocaleString('ko-KR')}원`:''}`;
 const ready=connected&&block!=='not-sleep';
 const note=!connected?'제한 앱을 연결하면 쓸 수 있어요':block==='open'?'긴급 해제 중 · 남은 시간 보기':block==='not-sleep'?`밤 9시부터 쓸 수 있어요 · ${cost}`:`꼭 써야 할 때만 · ${cost}`;
 return <Pressable testID="wallet-emergency" accessibilityRole="button" accessibilityLabel={`긴급 해제. ${note}`} accessibilityState={{disabled:!ready}} disabled={!ready} onPress={onOpen} style={({pressed})=>({flexDirection:'row',alignItems:'center',gap:12,padding:14,borderRadius:16,backgroundColor:c.card,borderWidth:1,borderColor:c.border,opacity:pressed?.7:1})}>
  <View style={{width:34,height:34,borderRadius:10,alignItems:'center',justifyContent:'center',backgroundColor:roles.danger.soft}}><Text style={{color:roles.danger.ink,fontWeight:'800'}}>!</Text></View>
  <View style={{flex:1,gap:2}}><Copy weight="700">긴급 해제</Copy><Copy muted size={12}>{note}</Copy></View>
  {ready?<Copy muted size={18}>›</Copy>:null}
 </Pressable>;
}

/** '자세히': 이번 주, 지난 14일, 기기 반영 대기·사용 조건 대기, 메뉴, 시간을 모으는 방법. 잔액·벌점 설명은 위에서 한 번만 한다. */
function WalletMore({navigation}:{navigation:RootScreenProps<'TimeWallet'>['navigation']}){
 const {data,dayKey,native}=useRoutine(),line=walletTimeline(data,dayKey,native),wallet=line.wallet;
 const use=timeUseStatus(wallet,dayKey,native,Date.now(),priorityGate(data,dayKey).blocked);
 const week=timeWeek(data,dayKey);
 const next=new Date();next.setHours(4,0,0,0);if(next.getTime()<=Date.now())next.setDate(next.getDate()+1);
 return <View style={{gap:12}}>
  <CardView>
   <View style={[u.row,{gap:2}]}><Copy weight="700">기기 상태</Copy><InfoTip text={['모든 제한 앱이 이 잔액을 함께 써요.','초기화되면 잔여 시간만 0분이 돼요. 학습 진도와 과거 기록은 남아요.']} label="기기 잔액 도움말" style={{marginVertical:-6}}/></View>
   <View style={u.between}><View style={[u.row,{gap:2}]}><Copy muted>지금 바로 사용 가능</Copy><InfoTip text={GATE_ENABLED?'시간 사용 설정을 켜도 입장 체크 전이거나 다른 잠금이 남으면 앱은 열리지 않아요.':'시간 사용 설정을 켜도 아침 루틴·취침·집중 같은 잠금이 남으면 앱은 열리지 않아요.'} label="바로 사용 도움말" style={{marginVertical:-6}}/></View><Copy>{wallet.available}분</Copy></View>
   {use.gateActive?<View style={u.between}><Copy muted>이번 입장권 남은 시간</Copy><Copy>{use.passLeft}분</Copy></View>:null}
   <View style={u.between}><Copy muted>사용 조건 대기</Copy><Copy>{wallet.held}분</Copy></View>
   <View style={u.between}><Copy muted>{wallet.connected?'기기 반영 대기':'연결 전 실천 적립'}</Copy><Copy>{wallet.pending}분</Copy></View>
   <Copy muted size={12}>개별 앱별 사용 기록은 수집하지 않아요.</Copy>
   <Copy size={13}>다음 초기화: {next.toLocaleString('ko-KR')}</Copy>
  </CardView>
  <WeekBars days={week} title="이번 주 적립" total={`${week.reduce((n,d)=>n+d.value,0)}분`} format={n=>String(n)}/>
  <WalletPenaltyDetails data={data} dayKey={dayKey} native={native} todayInTimeline/>
  <CardView style={{paddingVertical:0}}>
   <MenuRow icon="shield-checkmark-outline" title="제한 앱·권한 확인" subtitle={native?.authorized?`앱 ${native.selectedApps} · 카테고리 ${native.selectedCategories} · 웹 ${native.selectedWebsites}`:'권한이 연결되지 않았어요. 실제 차단 상태가 아니에요.'} onPress={()=>navigation.navigate('RoutineScreenTime')}/>
   <MenuRow title="돈 보상 지갑" subtitle="실천으로 적립 · 쓴 금액 차감" icon="wallet-outline" onPress={()=>navigation.navigate('MoneyWallet')}/>
  </CardView>
  <RewardSourcesCard/>
 </View>;
}
