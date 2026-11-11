import React,{useEffect,useRef,useState} from 'react';
import {Image,TextInput,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {effortPhotoMinutes,cancelEffortPhoto,recoverEffortPhotos} from '../../lib/effortPhoto';
import {runEffortPhoto,effortPhotoUnavailable,type EffortPhoto,type EffortPhotoServices} from '../../lib/effortPhotoFlow';
import {captureEffortPhoto,discardEffortPhotos,pruneEffortPhotos} from '../../lib/effortPhotoCamera';
import {useShowcase} from '../../lib/showcase';
import {useTheme} from '../../theme/ThemeContext';
import {radii,space} from '../../theme/tokens';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Link,Notice} from './ui';

/** Production has no network adapter until the server is reviewed. Tests inject a fake at this boundary only. */
export function EffortPhotoCard({analyze=effortPhotoUnavailable}:{analyze?:EffortPhotoServices['analyze']}){
 const {data,dayKey,ready,update,accountId}=useRoutine(),showcase=useShowcase(),{colors:c}=useTheme();
 const [open,setOpen]=useState(false),[scope,setScope]=useState(''),[before,setBefore]=useState<EffortPhoto|null>(null),[after,setAfter]=useState<EffortPhoto|null>(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[error,setError]=useState('');
 const live=useRef(true),generation=useRef(0),working=useRef(false),pending=useRef<string|null>(null),pictures=useRef<EffortPhoto[]>([]);
 const recovered=useRef<string|null>(null);
 const paid=effortPhotoMinutes(data,dayKey),unavailable=analyze===effortPhotoUnavailable;
 const erase=async()=>{await discardEffortPhotos(pictures.current);pictures.current=[];setBefore(null);setAfter(null);};
 useEffect(()=>{
  live.current=true;
  setBefore(null);setAfter(null);setOpen(false);setMessage('');pictures.current=[];
  try{pruneEffortPhotos()}catch{setError('남은 사진을 지우지 못했어요. 다시 열어 주세요.')}
  return()=>{live.current=false;generation.current++;const id=pending.current;if(id)void update(s=>cancelEffortPhoto(s,id)).catch(()=>{});void discardEffortPhotos(pictures.current).catch(()=>{});};
 },[dayKey,accountId]);
 useEffect(()=>{
  const key=`${accountId}:${dayKey}`;
  if(!ready||recovered.current===key)return;recovered.current=key;
  void update(recoverEffortPhotos).catch(()=>setError('청소 사진 기록을 확인하지 못했어요. 다시 열어 주세요.'));
 },[ready,dayKey,accountId,update]);
 const close=async()=>{
  generation.current++;setOpen(false);setMessage('');
  const id=pending.current;if(id)void update(s=>cancelEffortPhoto(s,id)).catch(()=>{});
  try{await erase()}catch(e){setError((e as Error).message)}
 };
 const take=async()=>{
  if(working.current||!scope.trim()||!ready)return;
  working.current=true;setBusy(true);setError('');const version=generation.current;
  try{
   const photo=await captureEffortPhoto();if(!photo)return;
   if(!live.current||version!==generation.current){await discardEffortPhotos([photo]);return;}
   pictures.current=[...pictures.current,photo];
   if(!before)setBefore(photo);else setAfter(photo);
  }catch(e){if(live.current)setError((e as Error).message)}
  finally{working.current=false;if(live.current)setBusy(false)}
 };
 const judge=async()=>{
  if(working.current||!before||!after||!ready)return;
  working.current=true;setBusy(true);setError('');setMessage('');
  const id=Crypto.randomUUID(),version=generation.current;pending.current=id;
  try{
   const result=await runEffortPhoto({id,day:dayKey,before,after,scope:scope.trim()},{update,analyze,discard:discardEffortPhotos,now:Date.now,isCurrent:()=>live.current&&version===generation.current});
   if(live.current&&version===generation.current)setMessage(result.stage==='retake'?'판정이 애매해요. 벌점은 없어요. 같은 범위를 전후로 다시 찍어 주세요.':result.minutes?`청소 ${result.stage==='complete'?'완료':'일부 완료'} · +${result.minutes}분을 저장했어요.`:'이미 받은 단계예요. 추가 지급은 없어요.');
  }catch(e){if(live.current&&version===generation.current)setError((e as Error).message)}
  finally{
   pending.current=null;pictures.current=[];working.current=false;
   if(live.current){setBefore(null);setAfter(null);setBusy(false)}
  }
 };
 if(showcase)return null;
 return <CardView>
  <Copy variant="section">청소 전후 사진</Copy>
  <Copy muted>책상 한 칸처럼 일부 +5분 · 정한 범위 완료 +10분</Copy>
  <Copy variant="caption" muted>오늘 {paid}/10분 · 일부 뒤 완료하면 차액 +5분 · 돈 보상은 없어요. 아침 청소 보상과 함께 받아요.</Copy>
  {unavailable?<Copy variant="caption" muted>AI 연결 준비 중이에요. 지금은 사진 보상을 지급하지 않아요.</Copy>:null}
  {!open?<Action secondary compact label={paid>=10?'오늘 청소 사진 보상 완료':'청소 사진 시작'} disabled={!ready||busy||paid>=10} onPress={()=>{setOpen(true);setError('');setMessage('')}}/>:<View style={{gap:space.sm}}>
   <Copy>먼저 청소할 범위를 정해 주세요.</Copy>
   <TextInput accessibilityLabel="청소할 범위" placeholder="예: 책상 오른쪽 한 칸" placeholderTextColor={c.textMuted} value={scope} onChangeText={setScope} editable={!before&&!busy} maxLength={80} style={{color:c.text,backgroundColor:c.inputBg,borderRadius:radii.chip,minHeight:48,padding:space.sm}}/>
   <Copy variant="caption" muted>같은 위치와 각도로 청소 전, 청소 후를 찍어요. 사람과 개인 정보는 빼 주세요.</Copy>
   <Copy variant="caption" muted>판정 뒤 사진은 이 폰에서 지워요. 우리 서버에 저장하지 않아요. 판정을 맡은 AI 회사(OpenAI)는 악용 감시를 위해 최대 30일 보관할 수 있어요.</Copy>
   {before?<Image source={{uri:before.uri}} accessibilityLabel="청소 전 사진" resizeMode="contain" style={{width:'100%',aspectRatio:4/3,borderRadius:radii.card}}/>:null}
   {after?<Image source={{uri:after.uri}} accessibilityLabel="청소 후 사진" resizeMode="contain" style={{width:'100%',aspectRatio:4/3,borderRadius:radii.card}}/>:null}
   {after?<Action label={busy?'사진을 확인하고 있어요…':'전후 사진 판정하기'} loading={busy} disabled={!ready||unavailable} onPress={()=>void judge()}/>:<Action label={before?'청소 후 사진 찍기':'청소 전 사진 찍기'} loading={busy} disabled={!ready||!scope.trim()||paid>=10} onPress={()=>void take()}/>}
   {busy?<Copy variant="caption" muted>나가면 판정을 취소해요. 벌점은 없어요.</Copy>:null}
   <Link muted label="사진 지우고 닫기" onPress={()=>void close()}/>
  </View>}
  {message?<Notice tone="success">{message}</Notice>:null}
  {error?<Notice tone="error">{error}</Notice>:null}
 </CardView>;
}
