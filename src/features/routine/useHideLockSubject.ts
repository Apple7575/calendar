import {useEffect,useState} from 'react';
import {hideLockSubject,hideLockSubjectLoaded,loadHideLockSubject,onHideLockSubject,setHideLockSubject} from '../../lib/lockScreenSubject';

/**
 * BL-45: the "잠금 화면·알림에 과목 숨기기" switch. The settings screen, the card gate and the next-study alarm see the
 * same value. loaded is false until the saved value is read: whatever shows a subject outside the app waits for it.
 */
export function useHideLockSubject():[boolean,(on:boolean)=>void,boolean]{
 const [on,setOn]=useState(hideLockSubject()),[loaded,setLoaded]=useState(hideLockSubjectLoaded());
 useEffect(()=>{const off=onHideLockSubject(v=>{setOn(v);setLoaded(true)});void loadHideLockSubject().then(v=>{setOn(v);setLoaded(true)});return off;},[]);
 return [on,v=>{void setHideLockSubject(v)},loaded];
}
