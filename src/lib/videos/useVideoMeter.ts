import {useCallback,useEffect,useRef} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {useRoutine} from '../../features/routine/RoutineProvider';
import {setScreenTimeVideoUse} from '../screenTime';

export type MeterState={seconds:number;sentMinutes:number};

/** 1초 한 번. 재생 중일 때만 초를 더하고, 꽉 찬 분이 보낸 분보다 많아지면 그 분(하루 누적)을 보낼 값으로 낸다. */
export function nextMeter(state:MeterState,playing:boolean):MeterState&{send:number|null}{
 if(!playing)return {...state,send:null};
 const seconds=state.seconds+1,minutes=Math.floor(seconds/60);
 return minutes>state.sentMinutes?{seconds,sentMinutes:minutes,send:minutes}:{seconds,sentMinutes:state.sentMinutes,send:null};
}

const storeKey=(day:string)=>`videoUseSeconds:${day}`;

/**
 * 앱 안 영상 사용 시간을 센다. 하루 누적 초는 폰(AsyncStorage)에 두고, 1분이 찰 때마다 스크린타임 지갑에 하루 누적 분을 보낸다(네이티브는 큰 값만 남김).
 * 시작 값은 폰에 남은 초와 네이티브 분×60 중 큰 쪽이라 다시 깔거나 다시 켜도 더 작은 수를 보내지 않는다.
 * remaining: 보상 모드가 켜져 있을 때만 받은 분 − 쓴 분. 아니면 null(차감 없음) — 그동안은 초를 세지 않아 나중에 켜도 차감되지 않는다.
 * 네이티브 분: 네이티브의 오늘(native.day)이 이 day일 때만 videoUseMinutes를 쓴다. 날이 바뀐 직후 어제 분이 오늘로 넘어오지 않게.
 */
export function useVideoMeter(day:string):{tick(playing:boolean):void;remaining:number|null;exhausted:boolean}{
 const {native,refreshNative}=useRoutine();
 const nativeMinutes=Math.max(0,native?.day===day?(native.videoUseMinutes??native.videoUseByDay?.[day]??0):(native?.videoUseByDay?.[day]??0));
 const remaining=native?.enabled&&native.rewardMode?native.grantedMinutes-native.consumedMinutes:null;
 const counting=useRef(remaining!==null);counting.current=remaining!==null;
 const state=useRef<MeterState>({seconds:0,sentMinutes:0}),seeded=useRef(false),refresh=useRef(refreshNative),nativeNow=useRef(nativeMinutes);
 refresh.current=refreshNative;nativeNow.current=nativeMinutes;
 useEffect(()=>{
  // 네이티브가 새로 받은 분은 다시 보내지 않고, 초도 그만큼은 올려 둔다(늦게 온 네이티브 값보다 작은 수를 보내지 않게).
  // 씨앗을 불러오기 전이면 씨앗이 최신 값을 읽으니 여기서는 건드리지 않는다(두 번 더하지 않게).
  if(!seeded.current)return;
  const s=state.current;
  if(nativeMinutes>s.sentMinutes||nativeMinutes*60>s.seconds)state.current={seconds:Math.max(s.seconds,nativeMinutes*60),sentMinutes:Math.max(s.sentMinutes,nativeMinutes)};
 },[nativeMinutes]);
 useEffect(()=>{
  let live=true;
  seeded.current=false;state.current={seconds:0,sentMinutes:0};
  (async()=>{
   let local=0;
   try{const raw=await AsyncStorage.getItem(storeKey(day));const n=Number(raw);if(raw!=null&&Number.isFinite(n)&&n>0)local=Math.floor(n);}catch{}
   if(!live)return;
   // 불러오는 동안 센 초는 새로 본 초라 위에 더한다.
   const s=state.current;
   const nm=nativeNow.current;
   state.current={seconds:Math.max(local,nm*60)+s.seconds,sentMinutes:Math.max(s.sentMinutes,nm)};
   seeded.current=true;
  })();
  return ()=>{live=false;};
 },[day]);
 const tick=useCallback((playing:boolean)=>{
  if(!playing||!counting.current)return;
  if(!seeded.current){state.current={...state.current,seconds:state.current.seconds+1};return;}
  const next=nextMeter(state.current,true);
  state.current={seconds:next.seconds,sentMinutes:next.sentMinutes};
  AsyncStorage.setItem(storeKey(day),String(next.seconds)).catch(()=>{});
  if(next.send!==null)setScreenTimeVideoUse(day,next.send).then(()=>refresh.current()).catch(()=>{});
 },[day]);
 return {tick,remaining,exhausted:remaining!==null&&remaining<=0};
}
