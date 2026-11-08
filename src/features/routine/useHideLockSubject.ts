import {useEffect,useState} from 'react';
import {hideLockSubject,loadHideLockSubject,onHideLockSubject,setHideLockSubject} from '../../lib/lockScreenSubject';

/** BL-45: the "잠금 화면에 과목 숨기기" switch. The settings screen and the card gate see the same value. */
export function useHideLockSubject():[boolean,(on:boolean)=>void]{
 const [on,setOn]=useState(hideLockSubject());
 useEffect(()=>{const off=onHideLockSubject(setOn);void loadHideLockSubject().then(setOn);return off;},[]);
 return [on,v=>{void setHideLockSubject(v)}];
}
