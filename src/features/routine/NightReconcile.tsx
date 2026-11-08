import {useEffect} from 'react';
import {runNightReconcile} from '../../lib/nightReconcile';
import {useRoutine} from './RoutineProvider';

/** BL-89: 기록을 다 불러온 뒤, 날이 바뀔 때마다 어제 숫자를 한 번 맞춰 본다. 화면에는 아무것도 그리지 않는다. 예시 기록 모드에는 넣지 않는다. */
export function NightReconcile(){
 const {ready,accountId,dayKey,data}=useRoutine();
 useEffect(()=>{
  if(ready&&accountId)void runNightReconcile(data);
  // 날이 바뀔 때만 돌려요. data가 바뀔 때마다 돌 일이 아니에요.
  // eslint-disable-next-line react-hooks/exhaustive-deps
 },[ready,accountId,dayKey]);
 return null;
}
