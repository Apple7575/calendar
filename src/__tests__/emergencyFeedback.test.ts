import {emptyData,type RoutineData} from '../lib/routineModel';
import {executeEmergencyUnlock} from '../lib/emergencyFeedback';
import {beginEmergencyUnlock,cancelEmergencyUnlock} from '../lib/emergencyUnlock';
const now=new Date(2026,10,11,22).getTime();
function setup(){let data=emptyData();const calls:any[]=[];const api={now:()=>now,nativeConfirmed:true,open:jest.fn(async()=>({until:now+900000})),update:jest.fn(async(fn:any,options?:any)=>{calls.push(options);data=fn(data)})};return {api,read:()=>data,calls}}

test('the same pending request never opens twice and a missing finish row never claims saved',async()=>{
 const duplicate=setup();await duplicate.api.update((data:RoutineData)=>beginEmergencyUnlock(data,'e','급함',now));
 expect((await executeEmergencyUnlock({id:'e',reason:'급함'},duplicate.api)).status).toBe('duplicate');
 expect(duplicate.api.open).not.toHaveBeenCalled();
 const missing=setup(),write=missing.api.update.getMockImplementation()!;let n=0;
 missing.api.update.mockImplementation(async(fn:any,options?:any)=>write((data:any)=>fn(++n===2?cancelEmergencyUnlock(data,'e'):data),options));
 expect((await executeEmergencyUnlock({id:'e',reason:'급함'},missing.api)).status).toBe('recovery-required');
 expect(missing.read().emergencyUnlocks).toBeUndefined();expect(missing.api.open).toHaveBeenCalledTimes(1);
});
test('native success then final save failure is recovery-needed and does not cancel or reopen',async()=>{
 const {api,read}=setup(),write=api.update.getMockImplementation()!;let n=0;
 api.update.mockImplementation(async(...args:any[])=>{if(++n===2)throw new Error('disk');return write(args[0],args[1])});
 const result=await executeEmergencyUnlock({id:'e',reason:'급한 연락'},api);
 expect(result.status).toBe('recovery-required');expect(result.message).not.toContain('열리지 않았고');expect(api.open).toHaveBeenCalledTimes(1);expect(api.update).toHaveBeenCalledTimes(2);expect(read().emergencyPending?.id).toBe('e');expect(read().emergencyUnlocks).toBeUndefined();
});
test('native failure cancels only its pending row and never produces a success receipt',async()=>{
 const {api,read,calls}=setup();api.open.mockRejectedValueOnce(new Error('native'));
 expect((await executeEmergencyUnlock({id:'e',reason:'급함'},api)).status).toBe('open-failed');
 expect(read().emergencyPending).toBeUndefined();expect(read().emergencyUnlocks).toBeUndefined();expect(calls.every(v=>!v)).toBe(true);
});
test('prepare save failure never calls native; successful finish requests feedback after save only',async()=>{
 const failed=setup();failed.api.update.mockRejectedValueOnce(new Error('disk'));
 expect((await executeEmergencyUnlock({id:'e',reason:'급함'},failed.api)).status).toBe('prepare-failed');expect(failed.api.open).not.toHaveBeenCalled();
 const ok=setup();expect((await executeEmergencyUnlock({id:'e',reason:'급함'},ok.api)).status).toBe('saved');expect(ok.read().emergencyUnlocks).toHaveLength(1);expect(ok.calls[1]).toMatchObject({penaltyReason:'긴급 해제',nativeConfirmed:true});
 expect((await executeEmergencyUnlock({id:'e',reason:'급함'},ok.api)).status).toBe('duplicate');expect(ok.api.open).toHaveBeenCalledTimes(1);
});
