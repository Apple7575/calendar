import {useEffect,useState} from 'react';
import {onGoogleLinkChange,readGoogleLinkedAt} from '../lib/googleLinkReminder';

/** 구글을 마지막으로 새로 연결한 때(기기 기록). 읽는 중 undefined, 기록 없음 null. 새 연결·끊김이 생기면 다시 읽는다. */
export function useGoogleLinkedAt(refreshKey?:unknown):number|null|undefined{
 const [linkedAt,setLinkedAt]=useState<number|null|undefined>(undefined);
 const [bump,setBump]=useState(0);
 useEffect(()=>onGoogleLinkChange(()=>setBump(n=>n+1)),[]);
 useEffect(()=>{
  let alive=true;
  void readGoogleLinkedAt().then(v=>{if(alive)setLinkedAt(v);});
  return ()=>{alive=false;};
 },[refreshKey,bump]);
 return linkedAt;
}
