let release:(v:string|null)=>void=()=>{};
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:()=>new Promise(r=>{release=r}),setItem:async()=>{}}}));
import {loadRestAlarmSetting,restAlarmOn,setRestAlarmOn,resetRestAlarmSettingForTest} from '../lib/restAlarmSetting';

test('a tap while the saved value is still loading wins over the late load',async()=>{
 resetRestAlarmSettingForTest();
 const loading=loadRestAlarmSetting();
 await setRestAlarmOn(false);
 release('on');
 expect(await loading).toBe(false);
 expect(restAlarmOn()).toBe(false);
});
