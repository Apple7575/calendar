import {executeEmergencyUnlock} from '../../lib/emergencyFeedback';
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Platform,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {beginEmergencyUnlock,cancelEmergencyUnlock,EMERGENCY_POLICY,emergencyBlock,emergencyOpenUntil,emergencyPrice,finishEmergencyUnlock} from '../../lib/emergencyUnlock';
import {penaltyLabel} from '../../lib/focusPenalty';
import {clockLabel} from '../../lib/focusJourney';
import {emergencyGoal,type GoalReminder} from '../../lib/goalReminder';
import {startEmergencyUnlock} from '../../lib/screenTime';
import {RootScreenProps} from '../../navigation/types';
import {space} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {Action,CardView,Copy,Field,Link,Notice,Page,Progress} from './ui';
import {GoalVoicePlay} from './GoalVoice';

const P=EMERGENCY_POLICY;
const BLOCKED={studying:'공부 중에는 쓸 수 없어요. 공부 잠금은 여기서 풀리지 않아요.','not-sleep':'긴급 해제는 취침 잠금 시간(21시~04시 30분)에만 쓸 수 있어요.'} as const;
/** The goal furthest behind, in the user's own words, above the price. It only shows; nothing here changes the rules. */
function GoalReminderCard({reminder:{goal,dueLabel,duePassed,week}}:{reminder:GoalReminder}){
 const theme=useTheme();
 return <View testID="emergency-goal"><CardView style={{gap:space.xs}}>
  <Copy variant="label" style={{color:colorRoles(theme).primary.ink}}>{'내 목표'+(dueLabel&&!duePassed?' · '+dueLabel:'')}</Copy>
  <Copy variant="heading">{goal.title}</Copy>
  {goal.why?<View style={{gap:2}}><Copy variant="caption" muted>내가 적은 이유</Copy><Copy numberOfLines={3}>{goal.why}</Copy></View>:null}
  <GoalVoicePlay goalId={goal.id}/>
  {week?<View style={{gap:space.xxs}}>
   <Copy variant="caption" muted>{`이번 주 ${week.count}일 / 주 ${week.target}일`}</Copy>
   <Progress value={week.count/Math.max(1,week.target)} label={`${goal.title} 이번 주 공부한 날 ${week.count}일, 목표 ${week.target}일`}/>
  </View>:null}
 </CardView></View>;
}
/** Opening the apps during the sleep lock. The price, a reason and a wait come first, so it is not done on reflex. */
export function EmergencyUnlockScreen({navigation}:RootScreenProps<'EmergencyUnlock'>){
 const {data,dayKey,native,update,refreshNative}=useRoutine(),[now,setNow]=useState(Date.now()),[reason,setReason]=useState(''),[wait,setWait]=useState<number>(P.waitSeconds),[busy,setBusy]=useState(false),[error,setError]=useState(''),[recovery,setRecovery]=useState(false),[recoveryId,setRecoveryId]=useState<string|null>(null);
 const submitting=useRef(false);
 const hasReason=!!reason.trim();
 useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),250);return()=>clearInterval(id)},[]);
 /** The wait starts once there is a reason, and starts over if it is cleared. */
 useEffect(()=>{
  if(!hasReason){setWait(P.waitSeconds);return}
  const started=Date.now(),id=setInterval(()=>{const left=P.waitSeconds-Math.floor((Date.now()-started)/1000);setWait(Math.max(0,left));if(left<=0)clearInterval(id)},250);
  return()=>clearInterval(id);
 },[hasReason]);
 const nativeUntil=native?.emergencyUntil,until=emergencyOpenUntil(data,nativeUntil,now),block=emergencyBlock(data,nativeUntil,now),price=emergencyPrice(data,now),supported=Platform.OS==='web'||!!native?.supportsEmergencyUnlock;
 const reminder=useMemo(()=>emergencyGoal(data,dayKey),[data,dayKey]);
 const recovered=!!recoveryId&&(data.emergencyUnlocks??[]).some(row=>row.id===recoveryId),needsRecovery=recovery&&!recovered;
 const submit=async()=>{
  if(submitting.current||busy||wait>0||!hasReason||needsRecovery||data.emergencyPending)return;
  submitting.current=true;setBusy(true);setError('');
  try{
   const id=Crypto.randomUUID();
   const result=await executeEmergencyUnlock({id,reason,nativeUntil},{update,open:startEmergencyUnlock,now:Date.now,nativeConfirmed:Platform.OS!=='web'});
   if(result.status==='saved')setReason('');
   else{setError(result.message);if(result.status==='recovery-required'){setRecovery(true);setRecoveryId(id);}}
  }finally{submitting.current=false;setBusy(false);void refreshNative()}
 };
 const recoveryNotice=recovered?<Notice>기기 기록에서 저장 결과를 확인했어요. 새 해제 요청은 보내지 않았어요. 확정 분과 금액은 기록에서 확인해 주세요.</Notice>:(needsRecovery||data.emergencyPending)?<Notice tone="warning">{error||'이전 해제 요청 기록을 확인하고 있어요. 새로 열지 말고 기기 상태와 기록을 확인해 주세요.'}</Notice>:error?<Notice tone="error">{error}</Notice>:null;
 const checkStatus=<Action secondary label="기기 상태 다시 확인" onPress={()=>void refreshNative()}/>;
 const close=<Link label="닫기" onPress={()=>navigation.goBack()}/>;
 if(until)return <Page title="긴급 해제" right={close}>
  <CardView><Copy variant="section">제한 앱이 열려 있어요</Copy><Copy variant="title" style={{fontVariant:['tabular-nums']}}>{clockLabel(Math.ceil((until-now)/1000))}</Copy><Copy>시간이 끝나면 앱이 꺼져 있어도 다시 잠겨요.</Copy><Copy variant="caption" muted>이 시간에 쓴 만큼은 다음 날 벌점으로 넘어가지 않아요. 긴급 해제 벌점만 붙어요.</Copy></CardView>
  {recoveryNotice}{needsRecovery||data.emergencyPending?checkStatus:null}
  {Platform.OS==='web'?<Notice>웹 미리보기라 실제 잠금은 바뀌지 않아요.</Notice>:null}
 </Page>;
 return <Page title="긴급 해제" right={close}>
  {recoveryNotice}{needsRecovery||data.emergencyPending?checkStatus:null}
  {block==='studying'||block==='not-sleep'?<Notice tone="warning">{BLOCKED[block]}</Notice>:null}
  {!supported?<Notice tone="warning">긴급 해제는 새 아이폰 빌드에서 쓸 수 있어요.</Notice>:null}
  {block?null:<>
   {reminder?<GoalReminderCard reminder={reminder}/>:null}
   <CardView>
    <Copy variant="heading">{'제한 앱을 '+P.minutes+'분 열어요'}</Copy>
    <Copy variant="section">{'오늘 '+price.order+'번째 · '+penaltyLabel(price)}</Copy>
    <Copy>기기에서 실제로 열린 뒤 벌점을 확정해요. 확정한 차감은 되돌릴 수 없어요.</Copy>
    <Copy variant="caption" muted>{P.penalties.map((p,i)=>(i===P.penalties.length-1?i+1+'번째부터':i+1+'번째')+' '+p.minutes+'분·'+p.won.toLocaleString('ko-KR')+'원').join(' / ')+(data.money?'':' · 돈 보상을 쓰지 않으면 돈은 빠지지 않아요')}</Copy>
    <Copy variant="caption" muted>벌점이 큰 날은 다음 날로 60분까지만 넘어가요.</Copy>
   </CardView>
   <CardView style={{gap:space.sm}}>
    <Field label="왜 지금 필요한가요?" value={reason} onChangeText={setReason} maxLength={P.reasonChars} placeholder="이유 한 줄"/>
    <Action variant="danger" loading={busy} disabled={!supported||!hasReason||wait>0||busy||needsRecovery||!!data.emergencyPending} label={!hasReason?'이유를 적어 주세요':wait>0?wait+'초 뒤에 누를 수 있어요':`벌점 ${price.minutes}분 · ${price.won.toLocaleString('ko-KR')}원 받고 ${P.minutes}분 열기`} onPress={()=>void submit()}/>
   </CardView>
  </>}
 </Page>;
}
/** The way in, shown only in the sleep lock's hours. */
export function EmergencyUnlockLink({onPress}:{onPress:()=>void}){
 const {data,native}=useRoutine(),block=emergencyBlock(data,native?.emergencyUntil),connected=Platform.OS==='web'||(!!native?.enabled&&!!native.rewardMode);
 if(!connected||block==='not-sleep')return null;
 return <Link label={block==='open'?'긴급 해제 중 · 남은 시간 보기':'꼭 써야 하나요? 긴급 해제'} onPress={onPress}/>;
}
