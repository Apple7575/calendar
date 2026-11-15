// "불러오는 중"은 회차를 막 시작해 아직 소리가 안 날 때만, 그것도 잠깐(400ms) 넘게 걸릴 때만 보인다.
// 문장이 끝나고 다음 문장으로 넘어갈 때도 플레이어 loading이 잠깐 켜지는데, 그때 글을 띄우면 0.01초 깜빡이며 화면이 밀렸다(#RRUWM).
import {useEffect,useState} from 'react';

export const LOADING_SHOW_AFTER_MS=400;
type Snap={status:string;loading?:boolean;starting?:boolean};

/** 회차 시작 불러오기인가(문장 사이 넘어가기·이어 듣기는 아님). */
export function isStartLoading(snap:Snap){return snap.status!=='idle'&&snap.loading===true&&snap.starting===true}

/** 시작 불러오기가 LOADING_SHOW_AFTER_MS 넘게 이어질 때만 true. */
export function useStartLoading(snap:Snap){
 const on=isStartLoading(snap),[late,setLate]=useState(false);
 useEffect(()=>{
  if(!on){setLate(false);return}
  const timer=setTimeout(()=>setLate(true),LOADING_SHOW_AFTER_MS);
  return()=>clearTimeout(timer);
 },[on]);
 return on&&late;
}
