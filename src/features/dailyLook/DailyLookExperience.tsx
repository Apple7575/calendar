import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import {Image,Linking,View} from 'react-native';
import {Action,CardView,Copy,Icon,Link,Notice,Page} from '../routine/ui';
import {space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {routineDay} from '../../lib/routineModel';
import type {DailyLookCameraResult} from '../../lib/dailyLookCamera';
import {DAILY_LOOK_ROLES,type DailyLookCapture,type DailyLookRole,type DailyLookSession} from '../../lib/dailyLookModel';
import {DailyLookError,type DailyLookOwner} from '../../lib/dailyLookStore';

export type DailyLookRuntime={owner:DailyLookOwner;uuid:()=>string;now:()=>Date;supported:boolean;capture:(role:DailyLookRole,current:()=>boolean)=>Promise<DailyLookCameraResult>;photoUri:(scope:string,sessionId:string,role:DailyLookRole,photo:DailyLookSession['face'])=>string};
type Phase='loading'|'blocked'|'draft'|'capturing'|'checking'|'confirmed'|'saving'|'saved';
const label={face:'얼굴',outfit:'착샷'};
const messages={read:'기록을 읽지 못했어요. 다시 확인해 주세요.',locked:'기록을 먼저 다시 확인해 주세요.',stale:'촬영 상태가 바뀌었어요. 다시 시작해 주세요.',day:'새벽 4시가 지났어요. 오늘 촬영을 다시 시작해 주세요.',duplicate:'같은 사진이 있어요. 다시 찍어 주세요.',already_saved:'오늘 사진이 이미 저장됐어요. 다시 확인해 주세요.',save:'저장하지 못했어요. 사진은 그대로 두고 다시 시도해 주세요.'};
/** This is the real RN flow. Production and synthetic review use identical controls. */
export function DailyLookExperience({runtime,day,onClose,preview=false}:{runtime:DailyLookRuntime;day:string;onClose:()=>void;preview?:boolean}){
 const {colors:c}=useTheme();const [phase,setPhase]=useState<Phase>('loading'),[photos,setPhotos]=useState<Partial<Record<DailyLookRole,DailyLookCapture>>>({}),[saved,setSaved]=useState<DailyLookSession>(),[error,setError]=useState(''),[denied,setDenied]=useState(false),[sessionId,setSessionId]=useState(runtime.uuid),[reload,setReload]=useState(0);
 const live=useRef(false),generation=useRef(0),busy=useRef(false);
 useLayoutEffect(()=>{live.current=true;return()=>{live.current=false;generation.current++;};},[runtime,day]);
 const operation=()=>{const token=++generation.current;return ()=>live.current&&token===generation.current;};
 const correctDay=()=>routineDay(runtime.now())===day;
 useEffect(()=>{
   const current=operation();setPhase('loading');setError('');busy.current=true;
   void runtime.owner.load(current).then(result=>{if(!current())return;const existing=result.sessions.find(s=>s.day===day);setSaved(existing);setPhase(existing?'saved':'draft');}).catch(()=>{if(current()){setError(messages.read);setPhase('blocked');}}).finally(()=>{if(current())busy.current=false;});
   return()=>{generation.current++;};
 },[runtime,day,reload]);
 const reset=()=>{generation.current++;busy.current=false;setPhotos({});setSessionId(runtime.uuid());setError('');setDenied(false);setPhase('draft');};
 async function take(role:DailyLookRole){
   if(busy.current)return;if(!correctDay()){setError(messages.day);return;}busy.current=true;const current=operation();setError('');setDenied(false);setPhase('capturing');
   try{
     const result=await runtime.capture(role,current);if(!current())return;
     if(!correctDay()){setPhotos({});setError(messages.day);setPhase('draft');return;}
     if(result.kind==='taken')setPhotos(previous=>({...previous,[role]:result.photo}));
     if(result.kind==='denied'){setError('카메라 권한을 허용해 주세요.');setDenied(!result.canAskAgain);}
     if(result.kind==='unsupported')setError('이 기기에서는 촬영을 지원하지 않아요. iPhone 앱에서 찍어 주세요.');
     if(result.kind==='failed')setError('촬영하지 못했어요. 다시 찍어 주세요.');
     setPhase('draft');
   }catch{if(current()){setError('촬영하지 못했어요. 다시 찍어 주세요.');setPhase('draft');}}
   finally{if(current())busy.current=false;}
 }
 async function check(){
   if(!photos.face||!photos.outfit||busy.current)return;
   busy.current=true;const current=operation();setPhase('checking');setError('');
   try{
     const latest=await runtime.owner.load(current);if(!current())return;
     if(!correctDay()){setError(messages.day);setPhase('draft');return;}
     const existing=latest.sessions.find(s=>s.day===day);
     if(existing){setSaved(existing);setPhase('saved');return;}
     const hashes=new Set(latest.sessions.flatMap(s=>[s.face.hash,s.outfit.hash]));
     if(photos.face.hash===photos.outfit.hash||hashes.has(photos.face.hash)||hashes.has(photos.outfit.hash)){setError(messages.duplicate);setPhase('draft');return;}
     setPhase('confirmed');
   }catch{if(current()){setError(messages.read);setPhase('blocked');}}
   finally{if(current())busy.current=false;}
 }
 async function save(){
   if(phase!=='confirmed'||!photos.face||!photos.outfit||busy.current)return;
   busy.current=true;const current=operation();setPhase('saving');setError('');
   try{
     const result=await runtime.owner.save({id:sessionId,day,face:photos.face,outfit:photos.outfit},()=>current()&&correctDay());
     if(!current())return;setSaved(result);setPhotos({});setPhase('saved');
   }catch(e){if(current()){const code=e instanceof DailyLookError?e.code:'save';setError(messages[code]);setPhase(code==='read'||code==='locked'?'blocked':'draft');}}
   finally{if(current())busy.current=false;}
 }
 const waiting=['loading','capturing','checking','saving'].includes(phase),complete=!!photos.face&&!!photos.outfit;
 const storedUri=(role:DailyLookRole)=>{if(!saved)return undefined;try{return runtime.photoUri(runtime.owner.scope,saved.id,role,saved[role]);}catch{return undefined;}};
 return <Page title="오늘의 모습" right={<Link label="닫기" disabled={phase==='saving'} onPress={()=>{generation.current++;onClose();}}/>}>
  {preview?<Notice>검수용 예시예요. 실제 사진·계정·저장은 사용하지 않아요.</Notice>:null}
  <Copy muted variant="caption">{day} · 하루는 새벽 4시에 바뀌어요</Copy>
  {phase==='loading'?<View accessibilityLiveRegion="polite"><Copy>기록 확인 중…</Copy></View>:null}
  {phase==='saved'?<><Copy variant="section">오늘 사진을 저장했어요</Copy><Copy muted variant="caption">촬영 시각 {saved?new Date(saved.createdAt).toLocaleString():''}</Copy></>:<Copy variant="section">얼굴 한 장, 오늘 입은 옷 한 장</Copy>}
  {phase!=='loading'&&phase!=='blocked'?DAILY_LOOK_ROLES.map((role,index)=>{
    const uri=phase==='saved'?storedUri(role):photos[role]?.uri;
    return <CardView key={role}><View style={{flexDirection:'row',gap:space.sm,alignItems:'center'}}><Icon name={role==='face'?'person-outline':'shirt-outline'} color={c.primary}/><Copy variant="label">{index+1}. {label[role]}</Copy></View>
      {uri?<Image accessibilityLabel={`${label[role]} ${phase==='saved'?'저장 사진':'촬영 미리보기'}`} source={{uri}} resizeMode="contain" style={{width:'100%',height:220,borderRadius:16,backgroundColor:c.background}}/>:<Copy muted variant="caption">{phase==='saved'?'사진 파일을 찾지 못했어요. 기록은 보존돼요.':role==='face'?'얼굴이 잘 보이게 찍어 주세요.':'입은 옷이 잘 보이게 찍어 주세요.'}</Copy>}
      {phase!=='saved'?<Action label={photos[role]?'다시 찍기':`${label[role]} 찍기`} icon="camera-outline" secondary={!!photos[role]||role==='outfit'&&!photos.face} disabled={waiting||(role==='outfit'&&!photos.face)||!runtime.supported} onPress={()=>void take(role)} accessibilityLabel={`${label[role]} ${photos[role]?'다시 찍기':'찍기'}`}/>:null}
    </CardView>;
  }):null}
  {!runtime.supported&&phase!=='saved'?<Notice>이 기기에서는 촬영을 지원하지 않아요. iPhone 앱에서 찍어 주세요.</Notice>:null}
  {error?<Notice tone="error">{error}</Notice>:null}
  {denied?<Action label="권한 설정" icon="settings-outline" secondary onPress={()=>{void Linking.openSettings().catch(()=>setError('기기 설정에서 카메라 권한을 확인해 주세요.'));}}/>:null}
  {phase==='blocked'?<Action label="다시 확인" icon="refresh-outline" onPress={()=>setReload(n=>n+1)}/>:null}
  {phase==='capturing'?<Copy>카메라에서 찍거나 취소해 주세요.</Copy>:null}
  {phase==='checking'?<Copy>같은 사진인지 확인 중…</Copy>:null}
  {phase==='confirmed'||phase==='saving'?<><Notice>동일한 사진 파일은 없어요. 닮은 사진인지는 판단하지 않아요.</Notice><Action label="두 장 저장" icon="save-outline" loading={phase==='saving'} onPress={()=>void save()}/></>:null}
  {phase==='draft'&&complete?<Action label="중복 확인" icon="checkmark-outline" onPress={()=>void check()}/>:null}
  {(phase==='draft'||phase==='confirmed')&&(photos.face||photos.outfit)?<Action label="촬영 취소" secondary onPress={reset}/>:null}
  <Copy muted variant="caption">사진과 기록은 이 기기에만 보관해요. 앱 JSON 백업에는 둘 다 빠져요. iPhone 자체 백업에는 포함될 수 있어요.</Copy>
  <Copy muted variant="caption">iPhone 복원으로 사진이 돌아온다고 보장할 수 없어요. 앱 JSON 복원은 이 기록을 교체하지 않아요.</Copy>
  <Copy muted variant="caption">AI 평가와 보상은 연결하지 않았어요.{phase==='saved'?' 저장한 사진은 자동 교체하지 않아요.':''}</Copy>
 </Page>;
}
