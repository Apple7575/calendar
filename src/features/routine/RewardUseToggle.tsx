import {isShowcase} from '../../lib/showcase';
import React,{useRef,useState} from 'react';
import {Alert,Pressable,Switch,View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {getDay} from '../../lib/routineModel';
import {timeWallet} from '../../lib/timeWallet';
import {timeUseStatus} from '../../lib/timeUseStatus';
import {getScreenTimeStatus,runScreenTimeAction,syncRoutineRewards,type ScreenTimeStatus} from '../../lib/screenTime';
import {rewardSyncExtras} from '../../lib/focusPenalty';
import {useTheme} from '../../theme/ThemeContext';
import {wordDailyCap} from '../../lib/studyRewards';
import {priorityGate} from '../../lib/priorityPlan';
import {useRoutine} from './RoutineProvider';
import {FeatureBoundary} from './FeatureBoundary';
import {GATE_ENABLED,loadPassMinutes,onPassMinutes,passMinutes} from '../../lib/useGate';
import {Copy,Link,u} from './ui';
/** The on/off rules of reward use, shared by the switch and the rest screen's button. */
export function useRewardUse(onConnect?:()=>void){
 const {data,dayKey,accountId,native,refreshNative,ready,readSaved}=useRoutine(),navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),inFlight=useRef(false);
 const gate=priorityGate(data,dayKey),day=getDay(data,dayKey),wallet=timeWallet(day,dayKey,native),status=timeUseStatus(wallet,dayKey,native,Date.now(),gate.blocked),on=status.on;
 const focus=!!native?.focusUntil&&native.focusUntil>Date.now();
 const canStartFor=(state:ScreenTimeStatus|null)=>{const w=timeWallet(day,dayKey,state);return ready&&!gate.blocked&&(!gate.required||!!state?.supportsPriorityGate)&&w.connected&&state?.day===dayKey&&w.morning&&w.balance>0&&!state?.sleepLocked&&!((state?.focusUntil??0)>Date.now())&&!data.pendingStudyAdjustment;};
 const canStart=canStartFor(native);
 const connect=onConnect??(()=>navigation.navigate('RoutineScreenTime'));
 const explain=(title:string,message:string,actionLabel?:string,action?:()=>void)=>{
  setError(message);Alert.alert(title,message,action?[{text:'닫기',style:'cancel'},{text:actionLabel??'확인',onPress:action}]:[{text:'확인'}]);
 };
 const change=async(value:boolean,isCurrent:()=>boolean=()=>true,actionNative:ScreenTimeStatus|null=native)=>{
  // Home supplies its verified read; other callers keep the Provider snapshot.
  const native=actionNative,wallet=timeWallet(day,dayKey,native),focus=(native?.focusUntil??0)>Date.now();
  // BL-39: 예시 기록 모드에서는 시간 사용(잠금 풀기·다시 잠그기)을 기기에 보내지 않는다.
  if(inFlight.current||isShowcase()||!isCurrent())return;
  if(value){
   if(!ready){explain('기록을 불러오고 있어요','잔액과 잠금 상태를 확인한 뒤 다시 눌러 주세요.');return;}
   if(data.pendingStudyAdjustment){explain('보상을 복원하고 있어요','취소한 카드의 보상을 기기에 반영한 뒤 사용할 수 있어요.');return;}
   if(!wallet.connected){explain('스크린타임 연결이 필요해요','제한할 앱과 스크린타임 권한을 확인하면 모은 시간을 사용할 수 있어요.','연결 설정',connect);return;}
   if(native?.day!==dayKey){explain('오늘 잔액을 확인하고 있어요','기기의 날짜와 잔액을 다시 확인해 주세요.','상태 다시 확인',()=>void refreshNative());return;}
   if(!wallet.morning){explain('아침 루틴을 먼저 마쳐 주세요',`남은 ${wallet.balance}분은 보관 중이에요. 아침 전체 또는 작은 목표를 마치면 사용할 수 있어요.`,'아침 루틴 열기',()=>navigation.navigate('GuidedRoutine',{slot:'morning'}));return;}
   if(gate.required&&!native?.supportsPriorityGate){explain('새 아이폰 빌드가 필요해요','이 설치본은 첫 공부 잠금을 지원하지 않아요. 계획과 실천 기록은 저장돼요. 새 빌드 설치 후 기기 잠금이 적용돼요.');return;}
   if(gate.blocked){explain('중요한 공부부터 작게 시작해요',gate.reason+' 다른 공부로 모은 시간은 그대로 보관돼요.','오늘의 첫 공부',()=>navigation.navigate('Main',{screen:'Today'}));return;}
   if(native?.sleepLocked){explain('취침 준비 시간이에요',`남은 ${wallet.balance}분은 보관 중이에요. 취침 잠금이 끝난 뒤 시간 사용을 켤 수 있어요. 꼭 써야 하면 벌점을 받고 긴급 해제할 수 있어요.`,'긴급 해제',()=>navigation.navigate('EmergencyUnlock'));return;}
   if(focus){
    const t=data.bookTimer,active=t&&t.phase!=='idle';
    const detail=active?`집중 공부 타이머가 ${t.running?'진행 중':'일시정지 상태'}이에요. 목표 시간을 채워 휴식을 시작하거나 타이머를 종료하면 시간 사용을 켤 수 있어요.`:'기기에 집중 잠금이 남아 있어요. 공부 타이머와 기기 상태를 확인해 주세요.';
    explain('집중 중에는 사용할 수 없어요',`잔액 ${wallet.balance}분은 사라지지 않았어요. ${detail}`,'집중 공부 열기',()=>navigation.navigate('BookStudy'));return;
   }
   if(wallet.balance<=0){explain('지금 사용할 잔액이 없어요',wallet.pending>0?`${wallet.pending}분이 기기 반영 대기 중이에요. 상태를 다시 확인해 주세요.`:'남은 시간이 0분이에요. 루틴이나 공부로 시간을 모은 뒤 켤 수 있어요.',wallet.pending>0?'상태 다시 확인':'학습 열기',()=>wallet.pending>0?void refreshNative():navigation.navigate('Main',{screen:'Study'}));return;}
  }
  inFlight.current=true;setBusy(true);setError('');
  try{
   if(value){const record=readSaved(),saved=getDay(record,dayKey);await syncRoutineRewards(dayKey,{...saved.paid,book:saved.bonus?.book??0,extra:saved.bonus?.words??0,quick:saved.bonus?.quick??0,wordDailyCap:wordDailyCap(record,dayKey),...(native?.supportsOrderBonus?{order:saved.bonus?.order??0}:{}),...(native?.supportsFreeStudyRewards?{freeStudy:saved.bonus?.freeStudy??0}:{}),...rewardSyncExtras(record,dayKey,native)});}
   if(!isCurrent())return;
   await runScreenTimeAction(value?'startRewardUse':'pauseRewardUse');
   return true;
  }catch(e){explain('시간 사용을 변경하지 못했어요',e instanceof Error?e.message:'기기 상태를 확인하고 다시 시도해 주세요.','상태 다시 확인',()=>void refreshNative());}
  finally{await refreshNative();inFlight.current=false;setBusy(false);}
 };
 return {busy,error,on,wallet,gate,focus,canStart,canStartFor,connect,change,native,status,day,dayKey,accountId,refreshNative};
}
/** BL-55: with the gate on and use on, a line that opens the gate, or how much of the pass is left. */
function GateLine({status,open}:{status:ReturnType<typeof timeUseStatus>;open:()=>void}){
 const [minutes,setMinutes]=React.useState(passMinutes());
 React.useEffect(()=>{const off=onPassMinutes(setMinutes);void loadPassMinutes().then(setMinutes);return off;},[]);
 if(!status.gateActive)return null;
 return status.passLeft>0?<Copy size={12} muted>{`입장권 ${status.passLeft}분 남음 · 총 잔액 ${status.totalMinutes}분`}</Copy>:status.gateReady?<Link label={`입장 체크 · 잔액 안에서 최대 ${Math.min(minutes,status.totalMinutes)}분`} onPress={open}/>:null;
}
export function RewardUseToggle({onConnect,compact=false,inline=false,toolbar=false,switchOnly=false,leading}:{onConnect?:()=>void;compact?:boolean;inline?:boolean;toolbar?:boolean;/** 시간 보관함 큰 숫자 카드 오른쪽: '시간 사용' 이름과 스위치만. */switchOnly?:boolean;/** 11/19 오늘 홈 한 줄 요약: toolbar와 같은 켜기·끄기 규칙으로, 설명 글 대신 이 내용(연속·시간·돈 값) 오른쪽 끝에 스위치만 둔다. */leading?:React.ReactNode}){
 const {colors:c}=useTheme(),navigation=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const use=useRewardUse(onConnect),{busy,error,canStart,connect,change,day,dayKey,accountId,native,refreshNative}=use;
 const [homeBusy,setHomeBusy]=useState(false),[homeError,setHomeError]=useState(''),[readFailed,setReadFailed]=useState(false);
 const [verified,setVerified]=useState<{source:ScreenTimeStatus|null;value:ScreenTimeStatus|null}>();
 const homeFlight=useRef<number|null>(null),reads=useRef(0),live=useRef(true),current=useRef({native,dayKey,accountId,generation:0});
 current.current={native,dayKey,accountId,generation:current.current.generation+(current.current.dayKey!==dayKey||current.current.accountId!==accountId?1:0)};
 React.useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
 const readHome=React.useCallback(async()=>{
  const owner=current.current,read=++reads.current;
  try{const value=await getScreenTimeStatus();if(live.current&&read===reads.current&&current.current.generation===owner.generation){setVerified({source:owner.native,value});setReadFailed(false);setHomeError('')}return value;}
  catch(e){if(live.current&&read===reads.current&&current.current.generation===owner.generation){setReadFailed(true);setHomeError('기기 상태를 확인하지 못했어요. 다시 확인해 주세요.')}throw e;}
 },[]);
 React.useEffect(()=>{if(!toolbar)return;setVerified(undefined);setHomeBusy(false);setHomeError('');setReadFailed(false);void readHome().catch(()=>{});return navigation.addListener?.('focus',()=>{void readHome().catch(()=>{})});},[toolbar,navigation,dayKey,accountId,readHome]);
 const shownNative=toolbar&&verified&&verified.source===native?verified.value:native;
 const wallet=toolbar?timeWallet(day,dayKey,shownNative):use.wallet,status=toolbar?timeUseStatus(wallet,dayKey,shownNative,Date.now(),use.gate.blocked):use.status,on=status.on;
 const changeHome=async(value:boolean)=>{
  if(homeFlight.current===current.current.generation||isShowcase())return;
  const owner=current.current;homeFlight.current=owner.generation;setHomeBusy(true);setHomeError('');
  const stillOwned=()=>live.current&&current.current.generation===owner.generation,stillHere=()=>stillOwned()&&navigation.isFocused?.()!==false;
  let prepared=false;
  const restorePreparation=async()=>{
   if(!prepared||!stillOwned())return;const actual=await readHome();if(!stillOwned())return;
   if(actual?.day===dayKey&&actual.usingRewards===true&&actual.locked===true&&!((actual.passMinutesLeft??0)>0)){
    await runScreenTimeAction('pauseRewardUse');await refreshNative();const after=await readHome();
    if(stillOwned()&&after?.usingRewards!==false)throw new Error('사용 설정 복원을 확인하지 못했어요. 상태를 다시 확인해 주세요.');
   }
   prepared=false;
  };
  try{
   if(!value){await change(false,stillHere);if(stillHere())await readHome();return;}
   const before=await readHome();
   if(!stillHere())return;
   // 11/19: 관문을 숨긴 빌드에서는 켜기가 그냥 켜기다(입장 체크로 가지 않고, 잠김이 남아도 되돌려 끄지 않는다).
   if(!GATE_ENABLED){await change(true,stillHere,before);if(stillHere())await readHome();return;}
   if(!use.canStartFor(before)){await change(true,stillHere,before);return;}
   const readyForGate=(state:ScreenTimeStatus|null)=>{
    const w=timeWallet(day,dayKey,state),s=timeUseStatus(w,dayKey,state,Date.now(),use.gate.blocked);
    return {wallet:w,status:s};
   };
   const beforeView=readyForGate(before);
   if(!owner.accountId||!before||before.day!==dayKey||!beforeView.wallet.connected||!beforeView.wallet.morning||beforeView.wallet.balance<=0||before.sleepLocked||(before.focusUntil??0)>Date.now()||use.gate.blocked||before.priorityRequired&&!before.priorityComplete)throw new Error('기기 잠금 조건이 바뀌었어요. 상태를 다시 확인해 주세요.');
   if(before.useGate===true&&before.supportsUseGate!==true)throw new Error('입장 체크를 지원하는 아이폰 빌드에서 다시 확인해 주세요.');
   if(!before.usingRewards){if(await change(true,stillHere,before)!==true)return;prepared=true;}
   const actual=await readHome();if(!stillHere()){await restorePreparation();return;}
   if(!actual||actual.day!==dayKey||actual.usingRewards!==true)throw new Error('시간 사용 설정을 기기에서 확인하지 못했어요.');
   if(actual.locked===false)return; // Existing native rest/emergency policy is authoritative.
   if(readyForGate(actual).status.gateReady){navigation.navigate('UseGate',{homeUse:{restoreOff:!before.usingRewards,day:dayKey,accountId:owner.accountId}});prepared=false;return;}
   // Preparation did not reach the gate. Restore only our new, still-locked setting.
   await restorePreparation();
   throw new Error('지금은 입장 체크를 열 수 없어요. 표시된 기기 잠금 상태를 확인해 주세요.');
  }catch(e){let message=e instanceof Error?e.message:'시간 사용 상태를 확인하지 못했어요.';try{await restorePreparation()}catch(restoreError){message=restoreError instanceof Error?restoreError.message:message}if(stillHere())setHomeError(message);}
  finally{if(homeFlight.current===owner.generation)homeFlight.current=null;if(live.current&&current.current.generation===owner.generation)setHomeBusy(false);}
 };
 const controlBusy=busy||(toolbar&&homeBusy),control=<Switch accessibilityLabel="시간 사용" accessibilityHint="켜짐은 사용 설정이에요. 실제 열림은 기기 잠금 상태를 확인해요." accessibilityState={{disabled:controlBusy}} disabled={controlBusy} value={on} trackColor={{true:c.primary,false:c.border}} thumbColor={c.white} ios_backgroundColor={c.border} onValueChange={value=>void (toolbar?changeHome(value):change(value))}/>;
 const gateLine=!GATE_ENABLED?null:<FeatureBoundary name="useGate" fallback={null}><GateLine status={status} open={()=>navigation.navigate('UseGate')}/></FeatureBoundary>;
 const gateEntry=GATE_ENABLED&&shownNative?.supportsUseGate&&shownNative.useGate&&shownNative.locked&&wallet.balance>0?<Pressable accessibilityRole="button" accessibilityLabel="입장 체크하기" disabled={controlBusy||readFailed} accessibilityState={{disabled:controlBusy||readFailed}} onPress={()=>void changeHome(true)} style={{minHeight:44,justifyContent:'center'}}><Copy weight="800">입장 체크하기</Copy></Pressable>:null;
 if(toolbar&&leading)return <View testID="home-summary-line" style={{gap:4}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44,gap:8}}>
   <View style={{flex:1,minWidth:0}}>{leading}</View>
   {readFailed?<Link label="상태 다시 확인" onPress={()=>void readHome().catch(()=>{})}/>:<Pressable testID="reward-use-switch-area" accessible={false} disabled={controlBusy} onPress={()=>void changeHome(!on)} style={{minHeight:44,minWidth:56,alignItems:'flex-end',justifyContent:'center'}}>{control}</Pressable>}
  </View>{gateEntry}{homeError||error?<Copy size={12}>{homeError||error}</Copy>:null}
 </View>;
 if(toolbar)return <View style={{gap:4}}>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between',minHeight:44}}>
   <Pressable accessibilityRole="button" accessibilityLabel="사용 시간 상세" onPress={()=>navigation.navigate('TimeWallet')} style={{flex:1,minWidth:0,minHeight:44,justifyContent:'center'}}><Copy size={12} muted>{`남은 총 시간 ${wallet.balance}분 · 사용 설정 ${readFailed?'확인 필요':on?'켜짐':'꺼짐'}`}</Copy><Copy size={11} muted>{readFailed?'기기 상태를 다시 확인해 주세요.':status.access}</Copy></Pressable>
   {readFailed?<Link label="상태 다시 확인" onPress={()=>void readHome().catch(()=>{})}/>:<Pressable testID="reward-use-switch-area" accessible={false} disabled={controlBusy} onPress={()=>void changeHome(!on)} style={{minHeight:44,minWidth:64,alignItems:'flex-end',justifyContent:'center'}}>{control}</Pressable>}
  </View>{GATE_ENABLED&&shownNative?.supportsUseGate&&shownNative.useGate&&shownNative.locked&&wallet.balance>0?<Pressable accessibilityRole="button" accessibilityLabel="입장 체크하기" disabled={controlBusy||readFailed} accessibilityState={{disabled:controlBusy||readFailed}} onPress={()=>void changeHome(true)} style={{minHeight:44,justifyContent:'center'}}><Copy weight="800">입장 체크하기</Copy></Pressable>:null}{homeError||error?<Copy size={12}>{homeError||error}</Copy>:null}
 </View>;
 if(switchOnly)return <View style={{alignItems:'flex-end',gap:3}}><Copy size={12} muted>{busy?'반영 중…':'시간 사용'}</Copy>{control}</View>;
 if(inline)return <View style={{backgroundColor:c.card,borderRadius:20,padding:16,gap:7,borderWidth:1,borderColor:c.border}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:14}}>
   <Pressable testID="time-wallet-summary" accessibilityRole="button" accessibilityLabel="사용 시간 상세" onPress={()=>navigation.navigate('TimeWallet')} style={{flex:1,gap:3}}><Copy size={11} muted>남은 총 시간</Copy><Copy size={24} weight="800">{wallet.balance}분</Copy>{wallet.held>0?<Copy size={11} muted>{wallet.held}분 보관 중</Copy>:null}</Pressable>
   <View style={{alignItems:'center',gap:3}}><Copy size={10} muted>사용 설정 {on?'켜짐':'꺼짐'}</Copy>{control}</View>
  </View><Copy size={12} muted>{status.access}</Copy>{gateLine}{error?<Copy size={12}>{error}</Copy>:null}
 </View>;
 return <View style={{gap:3,paddingHorizontal:4}}>
  <View style={[u.between,{gap:14}]}><View style={{flex:1}}><Copy weight="800">남은 총 시간 {wallet.balance}분</Copy><Copy size={12}>시간 사용 설정 {on?'켜짐':'꺼짐'}</Copy><Copy muted size={12}>{busy?'기기에 반영하고 있어요…':status.access}</Copy></View>{control}</View>
  {!compact&&!wallet.connected?<Link label="제한 앱 연결 설정" onPress={connect}/>:null}
  {!compact&&!on&&!canStart&&!busy?<Link label="왜 켤 수 없나요?" onPress={()=>void change(true)}/>:null}
  {gateLine}{error?<Copy size={12}>{error}</Copy>:null}
 </View>;
}
