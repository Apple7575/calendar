import {useEffect,useState} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

const key=(id:string)=>`videoTimeException:${id}`;

export function saveVideoTimeException(id:string,enabled:boolean){
 return enabled?AsyncStorage.setItem(key(id),'1'):AsyncStorage.removeItem(key(id));
}

export function useVideoTimeException(id:string){
 const [selection,setSelection]=useState<{id:string;enabled:boolean}|null>(null);
 useEffect(()=>{
  let current=true;
  AsyncStorage.getItem(key(id)).then(value=>value==='1',()=>false).then(enabled=>{
   if(current)setSelection({id,enabled});
  });
  return()=>{current=false};
 },[id]);
 const ready=selection?.id===id;
 return {ready,enabled:ready&&selection.enabled,setEnabled:(enabled:boolean)=>setSelection({id,enabled})};
}
