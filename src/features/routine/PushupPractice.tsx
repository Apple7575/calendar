import React,{useEffect,useRef,useState} from 'react';
import {AppState,Modal,Platform,View,type ViewProps} from 'react-native';
import {requireNativeView,requireOptionalNativeModule} from 'expo';
import {useCameraPermissions} from 'expo-camera';
import {randomUUID} from 'expo-crypto';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {countPushup,emptyPushupCounter,type PushupPose} from '../../lib/pushupCounter';
import {creditPushups,pushupAward,pushupMinutes,type PushupPolicy} from '../../lib/pushupReward';
import {getDay,routineDay} from '../../lib/routineModel';
import {runScreenTimeAction} from '../../lib/screenTime';
import {useTheme} from '../../theme/ThemeContext';
import {useSession} from '../../hooks/useSession';
import {Action,Copy,Link,Notice,Page} from './ui';
import {useRoutine} from './RoutineProvider';

type CameraProps=ViewProps&{onPose:(event:{nativeEvent:{pose:PushupPose|'unavailable'}})=>void};
const PushupCamera=Platform.OS==='ios'&&requireOptionalNativeModule('RoutinePushup')
 ?requireNativeView<CameraProps>('RoutinePushup','PushupCameraView'):null;
const rates=[
 {repsPerSet:10,minutesPerSet:5,dailyMinutes:15},
 {repsPerSet:5,minutesPerSet:3,dailyMinutes:15},
 {repsPerSet:10,minutesPerSet:10,dailyMinutes:20},
] as const satisfies readonly PushupPolicy[];

export function PushupPractice({onClose}:{onClose:()=>void}){
 const {colors:c}=useTheme();
 const {data,dayKey,update,native,refreshNative}=useRoutine();
 const {session}=useSession(),rateKey=`routine.pushup-rate.v1:${session?.user.id??'local'}`;
 const [rate,setRate]=useState<{key:string;index:number}|null>(null);
 const policy=rate?.key===rateKey?rates[rate.index]:undefined;
 const rateLoaded=rate?.key===rateKey;
 const [,requestPermission]=useCameraPermissions();
 const [running,setRunning]=useState(false),[starting,setStarting]=useState(false),[count,setCount]=useState(0);
 const [saving,setSaving]=useState(false),[using,setUsing]=useState(false),[credited,setCredited]=useState(0);
 const [hint,setHint]=useState<'out'|'ready'>('out'),[error,setError]=useState('');
 const counter=useRef(emptyPushupCounter),attempt=useRef(0);
 const receipt=useRef<{id:string;day:string}|null>(null),paying=useRef(false);
 const minutes=policy?pushupAward(count,pushupMinutes(getDay(data,dayKey)),policy):0;
 useEffect(()=>{
  let current=true;
  AsyncStorage.getItem(rateKey).then(value=>{if(current)setRate({key:rateKey,index:value===null?-1:Number(value)})}).catch(()=>{
   if(current)setError('저장된 푸쉬업 보상 설정을 불러오지 못했어요.');
  });
  return()=>{current=false};
 },[rateKey]);
 const chooseRate=async(index:number)=>{
  if(paying.current)return;
  paying.current=true;setSaving(true);setError('');
  try{await AsyncStorage.setItem(rateKey,String(index));setRate({key:rateKey,index})}
  catch{setError('푸쉬업 보상 설정을 저장하지 못했어요.')}
  finally{paying.current=false;setSaving(false)}
 };
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   if(state==='background'){
    ++attempt.current;counter.current=countPushup(counter.current,'out');setRunning(false);setStarting(false);
   }
  });
  return()=>{++attempt.current;sub.remove()};
 },[]);
 const start=async()=>{
  if(starting||running||!PushupCamera)return;
  const id=++attempt.current;
  setStarting(true);setError('');
  try{
   const permission=await requestPermission();
   if(attempt.current!==id)return;
   if(!permission.granted){setError('기기 설정에서 카메라 권한을 허용해 주세요.');return;}
   receipt.current={id:randomUUID(),day:dayKey};counter.current=emptyPushupCounter;setCount(0);setCredited(0);setHint('out');setRunning(true);
  }catch{if(attempt.current===id)setError('카메라를 열지 못했어요. 다시 시도해 주세요.')}
  finally{if(attempt.current===id)setStarting(false)}
 };
 const redeem=async()=>{
  const row=receipt.current;
  if(!policy||!row||running||paying.current||row.day!==dayKey||row.day!==routineDay()||minutes<1)return;
  paying.current=true;setSaving(true);setError('');
  try{
   let added=0;
   await update(current=>{
    const next=creditPushups(current,row.day,row.id,count,policy);
    added=getDay(next,row.day).pushupCredits?.find(item=>item.id===row.id)?.minutes??0;
    return next;
   });
   setCredited(added);
  }catch{setError('운동 보상을 저장하지 못했어요. 다시 시도해 주세요.')}
  finally{paying.current=false;setSaving(false)}
 };
 const openApps=async()=>{
  if(using)return;
  setUsing(true);setError('');
  try{await runScreenTimeAction('startRewardUse');await refreshNative();onClose()}
  catch(e){setError(e instanceof Error?e.message:'이용 시간을 열지 못했어요. 시간 보관함을 확인해 주세요.')}
  finally{setUsing(false)}
 };
 const observe:CameraProps['onPose']=({nativeEvent:{pose}})=>{
  if(!running)return;
  if(pose==='unavailable'){setRunning(false);setError('카메라를 사용할 수 없어요. 잠시 후 다시 시도해 주세요.');return;}
  const before=counter.current,next=countPushup(before,pose);
  counter.current=next;
  if(next.count!==before.count)setCount(next.count);
  setHint(pose==='out'?'out':'ready');
 };
 return <Modal visible animationType="slide" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:c.background}}><Page title="푸쉬업" right={<Link label="닫기" disabled={saving||using} onPress={onClose}/> }>
   <Copy muted>폰을 옆에 세우고 어깨부터 발목까지 화면에 들어오게 해 주세요.</Copy>
   {running&&PushupCamera?<PushupCamera style={{width:'100%',height:270,borderRadius:16,overflow:'hidden',backgroundColor:'#000'}} onPose={observe}/>:null}
   <Copy variant="title">{count}회</Copy>
   {policy?<Copy muted>{policy.repsPerSet}회당 {policy.minutesPerSet}분 · 하루 최대 {policy.dailyMinutes}분</Copy>:null}
   {PushupCamera&&rateLoaded&&!policy&&!running?<View style={{gap:8}}>
    <Copy weight="800">푸쉬업 보상 정하기</Copy>
    {rates.map((option,i)=><Action key={i} secondary={i!==0} disabled={saving} label={`${option.repsPerSet}회 → ${option.minutesPerSet}분 · 하루 최대 ${option.dailyMinutes}분${i===0?' · 추천':''}`} onPress={()=>void chooseRate(i)}/>)}
   </View>:null}
   {running?<Copy muted>{hint==='out'?'자세가 화면에 들어오면 셀 수 있어요.':'팔을 펴고 시작해요. 내려갔다가 올라오면 1회예요.'}</Copy>:null}
   {error?<Notice tone="warning">{error}</Notice>:null}
   {!PushupCamera?<Notice>푸쉬업 인식은 이 기능이 포함된 iPhone 빌드에서 할 수 있어요.</Notice>:null}
   {credited>0?<Notice tone="success">시간 보관함에 {credited}분을 적립했어요.</Notice>:null}
   {credited>0&&native?.enabled&&native.rewardMode?<Action label="모은 시간 사용하기" disabled={using} onPress={()=>void openApps()}/>:null}
   {!running&&credited===0&&minutes>0?<Action label={saving?'저장 중…':`${minutes}분 적립하기`} disabled={saving} onPress={()=>void redeem()}/>:null}
   <Action secondary={count>0&&!running} label={running?'그만 세기':starting?'카메라 준비 중…':count?'다시 세기':'카메라 켜고 세기'} disabled={starting||saving||using||!PushupCamera} onPress={()=>running?setRunning(false):void start()}/>
  </Page></View>
 </Modal>;
}
