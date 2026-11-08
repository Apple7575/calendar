import {useEffect,useRef} from 'react';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {setScreenTimeUseGate} from '../../lib/screenTime';
import {useRoutine} from './RoutineProvider';

/**
 * BL-55: keeps the phone's gate in step with the '앱 열기 전 관문' switch (off = reward use opens the apps at once, as before).
 * Only when the installed build knows the gate and the routine is connected. Rendered beside the other gates.
 */
export function UseGateSync(){
 const {native,ready,refreshNative}=useRoutine(),want=useFeatureSwitches().useGate,asked=useRef<boolean|null>(null);
 useEffect(()=>{
  if(!ready||!native?.supportsUseGate||!native.enabled||!native.rewardMode)return;
  if(native.useGate===want){asked.current=null;return;}
  if(asked.current===want)return;
  asked.current=want;
  void setScreenTimeUseGate(want).then(refreshNative).catch(()=>{asked.current=null;});
 },[ready,native?.supportsUseGate,native?.enabled,native?.rewardMode,native?.useGate,want,refreshNative]);
 return null;
}
