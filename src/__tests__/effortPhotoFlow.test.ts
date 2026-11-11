import {emptyData,routineDay} from '../lib/routineModel';
import {runEffortPhoto, type EffortPhotoServices} from '../lib/effortPhotoFlow';
import {cancelEffortPhoto,effortPhotoMinutes} from '../lib/effortPhoto';

const at=new Date(2026,10,11,10).getTime(),day=routineDay(new Date(at));
const photo=(hash:string)=>({uri:'file://'+hash,hash:hash.repeat(64),base64:'jpeg-'+hash});
function setup(){
 let data=emptyData();
 const api:EffortPhotoServices={update:async fn=>{data=fn(data)},analyze:jest.fn(async()=>({id:'id',stage:'complete'})),discard:jest.fn(async()=>{}),now:()=>at};
 return {api,read:()=>data,set:(next:typeof data)=>{data=next}};
}
test('fake server response grants exactly once; all files deleted even on save failure',async()=>{
 const {api,read}=setup();
 const result=await runEffortPhoto({id:'id',day,before:photo('a'),after:photo('b')},api);
 expect(result.stage).toBe('complete');expect(effortPhotoMinutes(read(),day)).toBe(10);
 expect(api.discard).toHaveBeenCalledWith([photo('a'),photo('b')]);
 expect(JSON.stringify(read())).not.toMatch(/file:|jpeg-|base64/);
});
test('request is not made if reservation save fails; deletes both pictures',async()=>{
 const {api}=setup();api.update=async()=>{throw new Error('disk')};
 await expect(runEffortPhoto({id:'id',day,before:photo('a'),after:photo('b')},api)).rejects.toThrow('disk');
 expect(api.analyze).not.toHaveBeenCalled();expect(api.discard).toHaveBeenCalledTimes(1);
});
test('mismatched response id pays zero and removes files',async()=>{
 const {api,read}=setup();api.analyze=async()=>({id:'other',stage:'complete'});
 await expect(runEffortPhoto({id:'id',day,before:photo('a'),after:photo('b')},api)).rejects.toThrow();
 expect(effortPhotoMinutes(read(),day)).toBe(0);expect(api.discard).toHaveBeenCalledTimes(1);
});
test('cancel while request is waiting prevents the late fake success paying',async()=>{
 const {api,read,set}=setup();let resolve!:(value:unknown)=>void;
 api.analyze=()=>new Promise(r=>{resolve=r});
 const running=runEffortPhoto({id:'id',day,before:photo('a'),after:photo('b')},api);
 await Promise.resolve();await Promise.resolve();
 set(cancelEffortPhoto(read(),'id'));resolve({id:'id',stage:'complete'});await running;
 expect(effortPhotoMinutes(read(),day)).toBe(0);
});
test('timeout cancels saved attempt and late completion cannot pay',async()=>{
 jest.useFakeTimers();
 try{
  const {api,read}=setup();api.analyze=()=>new Promise(()=>{});
  const run=runEffortPhoto({id:'id',day,before:photo('a'),after:photo('b')},api);
  const rejected=expect(run).rejects.toThrow();
  await jest.advanceTimersByTimeAsync(30000);await rejected;
  expect(effortPhotoMinutes(read(),day)).toBe(0);expect(read().effortPhotos!.attempts[0].status).toBe('canceled');
  expect(api.discard).toHaveBeenCalledTimes(1);
 }finally{jest.useRealTimers()}
});
test('daily cap short-circuits analyzer and cleanup still runs',async()=>{
 const {api}=setup();await runEffortPhoto({id:'id',day,before:photo('a'),after:photo('b')},api);
 (api.analyze as jest.Mock).mockClear();
 await expect(runEffortPhoto({id:'next',day,before:photo('c'),after:photo('d')},api)).rejects.toThrow();
 expect(api.analyze).not.toHaveBeenCalled();
});
