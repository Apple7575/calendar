jest.mock('expo',()=>({requireOptionalNativeModule:()=>null}));
import {createRadioMediaHub,type RadioMediaNative,type RadioMediaState} from '../lib/radioMediaControls';

const flush=async()=>{for(let i=0;i<20;i++)await Promise.resolve()};
const deferred=()=>{let done!:(value:boolean)=>void;const promise=new Promise<boolean>(r=>{done=r});return {promise,resolve:()=>done(true)}};
function fixture(){
 let listener:(e:any)=>void=()=>{};const remove=jest.fn();
 const native:RadioMediaNative={sync:jest.fn(async()=>{}),completeCommand:jest.fn(async()=>{}),addListener:jest.fn((_name,fn)=>{listener=fn;return {remove}})};
 const handlers={play:jest.fn(async()=>true),pause:jest.fn(async()=>true),next:jest.fn(async()=>true),previous:jest.fn(async()=>true),stop:jest.fn(async()=>true)};
 const hub=createRadioMediaHub(native),session=hub.open('long-radio',handlers);
 const state:RadioMediaState={status:'playing',playing:false,loading:true,title:'실제 이야기',episode:'N2 ep02',index:0,total:3,rate:1.2};
 session.update(state);
 const payload=()=>{const calls=(native.sync as jest.Mock).mock.calls.filter(c=>c[0]);return JSON.parse(calls[calls.length-1][0])};
 let request=0;
 const send=(command:string,sessionId=payload().sessionId,commandId=`command-${++request}`)=>{listener({sessionId,commandId,command});return commandId};
 return {native,hub,session,handlers,state,payload,send,remove,getListener:()=>listener};
}

test('a pending load publishes no playing rate; actual sound state and segment title update it',async()=>{
 const f=fixture();await flush();expect(f.payload()).toMatchObject({playing:false,loading:true,title:'실제 이야기',episode:'N2 ep02',index:0,total:3,canPrevious:false,canNext:true});
 f.session.update({...f.state,playing:true,loading:false,index:1});await flush();expect(f.payload()).toMatchObject({playing:true,loading:false,index:1,rate:1.2,canPrevious:true});
 f.session.clear();await flush();expect(f.native.sync).toHaveBeenLastCalledWith(null);expect(f.remove).toHaveBeenCalledTimes(1);
});
test('remote pause reaches the retained engine even while play is pending, and duplicates do not queue',async()=>{
 const f=fixture();f.session.update({...f.state,status:'paused',loading:false});await flush();
 const wait=deferred();f.handlers.play.mockImplementation(()=>wait.promise);
 f.send('play');f.send('play');await flush();expect(f.handlers.play).toHaveBeenCalledTimes(1);
 f.session.update({...f.state});f.send('pause');f.send('pause');await flush();expect(f.handlers.pause).toHaveBeenCalledTimes(1);
 wait.resolve();await flush();f.session.clear();
});
test('next/previous respect segment boundaries; previous waits for loading, next stays on during loading (Task R)',async()=>{
 const f=fixture();await flush();f.send('previous');await flush();expect(f.handlers.previous).not.toHaveBeenCalled();
 f.session.update({...f.state,index:1});await flush();f.send('previous');await flush();expect(f.handlers.previous).not.toHaveBeenCalled();
 f.send('next');await flush();expect(f.handlers.next).toHaveBeenCalledTimes(1);
 f.session.update({...f.state,playing:true,loading:false,index:1});await flush();f.send('previous');await flush();expect(f.handlers.previous).toHaveBeenCalledTimes(1);
 f.session.update({...f.state,playing:true,loading:false,index:2});await flush();expect(f.payload().canNext).toBe(false);f.send('next');await flush();expect(f.handlers.next).toHaveBeenCalledTimes(1);f.session.clear();
});
test('lock-screen next while a load is pending reaches the engine again (it cancels the earlier load)',async()=>{
 const f=fixture();await flush();
 const first=deferred();f.handlers.next.mockImplementationOnce(()=>first.promise.then(()=>false));
 const a=f.send('next');await flush();expect(f.payload().canNext).toBe(true);
 const b=f.send('next');await flush();expect(f.handlers.next).toHaveBeenCalledTimes(2);
 first.resolve();await flush();
 expect(f.native.completeCommand).toHaveBeenCalledWith(f.payload().sessionId,a,false);
 expect(f.native.completeCommand).toHaveBeenCalledWith(f.payload().sessionId,b,true);
 f.session.clear();
});
test('replaced owners and cleared sessions reject retained stale callbacks and late metadata',async()=>{
 const f=fixture();await flush();const oldListener=f.getListener(),oldId=f.payload().sessionId;
 const newer=f.hub.open('commute-radio',f.handlers);newer.update({...f.state,title:'통근',loading:false,playing:true});await flush();
 oldListener({sessionId:oldId,commandId:'old-pause',command:'pause'});f.session.update({...f.state,title:'obsolete'});f.session.clear();await flush();
 expect(f.handlers.pause).not.toHaveBeenCalled();expect(f.payload().title).toBe('통근');
 const current=f.getListener(),id=f.payload().sessionId;newer.clear();await flush();current({sessionId:id,commandId:'old-play',command:'play'});await flush();expect(f.handlers.play).not.toHaveBeenCalled();
});
test('completion acknowledges actual handler result only after AV work resolves; timeout cancels and cannot later succeed',async()=>{
 const f=fixture();await flush();f.session.update({...f.state,status:'paused',loading:false});await flush();
 const wait=deferred();f.handlers.play.mockImplementationOnce(()=>wait.promise);
 const id=f.send('play');await flush();expect(f.native.completeCommand).not.toHaveBeenCalled();
 f.session.update({...f.state});f.send('cancel',f.payload().sessionId,id);await flush();expect(f.handlers.pause).toHaveBeenCalledTimes(1);
 wait.resolve();await flush();expect(f.native.completeCommand).toHaveBeenCalledWith(f.payload().sessionId,id,false);
 f.session.update({...f.state,status:'paused',loading:false});await flush();const retry=f.send('play');await flush();expect(f.native.completeCommand).toHaveBeenCalledWith(f.payload().sessionId,retry,true);f.session.clear();
});
test('a rejected previous engine stop blocks the next engine ready contract',async()=>{
 const f=fixture();await flush();f.handlers.stop.mockResolvedValueOnce(false);
 const next=f.hub.open('commute-radio',f.handlers);await expect(next.ready).rejects.toThrow('Previous radio could not stop');next.clear();
});
test('native failures or unavailable native module never break the sound engine; rejected commands can retry',async()=>{
 const f=fixture();await flush();f.handlers.pause.mockRejectedValueOnce(Error('interrupted'));f.send('pause');await flush();f.send('pause');await flush();expect(f.handlers.pause).toHaveBeenCalledTimes(2);
 (f.native.sync as jest.Mock).mockRejectedValueOnce(Error('unavailable'));f.session.update({...f.state,loading:false});await flush();f.session.clear();await flush();
 const unsupported=createRadioMediaHub(null).open('long-radio',f.handlers);expect(unsupported.supported).toBe(false);expect(()=>unsupported.update(f.state)).not.toThrow();unsupported.clear();
});
test('the commute radio keeps the old rule: no next during loading, no second next while one is pending',async()=>{
 let listener:(e:any)=>void=()=>{};
 const native:RadioMediaNative={sync:jest.fn(async()=>{}),completeCommand:jest.fn(async()=>{}),addListener:jest.fn((_n,fn)=>{listener=fn;return {remove(){}}})};
 const wait=deferred();
 const handlers={play:jest.fn(async()=>true),pause:jest.fn(async()=>true),next:jest.fn(()=>wait.promise),previous:jest.fn(async()=>true),stop:jest.fn(async()=>true)};
 const session=createRadioMediaHub(native).open('commute-radio',handlers);
 const base:RadioMediaState={status:'playing',playing:false,loading:true,title:'통근',episode:'e',index:0,total:3,rate:1};
 session.update(base);await flush();
 const payload=()=>{const calls=(native.sync as jest.Mock).mock.calls.filter(c=>c[0]);return JSON.parse(calls[calls.length-1][0])};
 expect(payload().canNext).toBe(false);
 listener({sessionId:payload().sessionId,commandId:'n1',command:'next'});await flush();expect(handlers.next).not.toHaveBeenCalled();
 session.update({...base,loading:false,playing:true});await flush();expect(payload().canNext).toBe(true);
 listener({sessionId:payload().sessionId,commandId:'n2',command:'next'});listener({sessionId:payload().sessionId,commandId:'n3',command:'next'});await flush();
 expect(handlers.next).toHaveBeenCalledTimes(1);
 wait.resolve();await flush();session.clear();
});
