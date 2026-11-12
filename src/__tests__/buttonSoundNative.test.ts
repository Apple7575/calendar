const preference={soundId:'wood-tap',volume:'quiet'};
function fixture(supported=true,platform='ios',legacy:boolean|'async'=false){
  const play=jest.fn().mockResolvedValue('requested'),state={currentState:'active'};
  let current:string|null=null,sequence=0;
  const beginScope=jest.fn(()=>{current=`opaque-${++sequence}`;return current});
  const endScope=jest.fn((token:string)=>{if(current===token)current=null});
  jest.resetModules();
  jest.doMock('react-native',()=>({AppState:state,Platform:{OS:platform}}));
  jest.doMock('expo-modules-core',()=>({requireOptionalNativeModule:()=>supported?(legacy===true?{play}:{play,scopeVersion:()=>legacy==='async'?Promise.resolve(1):1,beginScope,endScope}):null}));
  const bridge=require('../lib/buttonSoundNative'),scope=bridge.beginButtonSoundScope();
  return {...bridge,play,state,scope,token:scope?.token??null,endScope,currentScope:()=>current};
}

test('off and unsupported never reach a native playback method',async()=>{
  const ready=fixture();expect(await ready.requestButtonSound({...preference,soundId:null},ready.token)).toBe('suppressed');expect(ready.play).not.toHaveBeenCalled();
  for(const [supported,platform] of [[false,'ios'],[true,'web']] as const){
    const f=fixture(supported,platform);expect(f.buttonSoundSupported).toBe(false);
    expect(await f.requestButtonSound(preference,f.token)).toBe('unsupported');expect(f.play).not.toHaveBeenCalled();
  }
});

test('background and invalid input fail closed',async()=>{
  const f=fixture();f.state.currentState='background';
  expect(await f.requestButtonSound(preference,f.token)).toBe('suppressed');f.state.currentState='active';
  expect(await f.requestButtonSound({...preference,soundId:'external'},f.token)).toBe('suppressed');expect(f.play).not.toHaveBeenCalled();
});

test('sound-only duplicate throttle never queues delayed replays',async()=>{
  const f=fixture();let finish!:(value:string)=>void;
  f.play.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve}));
  const first=f.requestButtonSound(preference,f.token);
  expect(await f.requestButtonSound(preference,f.token)).toBe('suppressed');
  finish('requested');expect(await first).toBe('requested');
  expect(await f.requestButtonSound(preference,f.token)).toBe('suppressed');expect(f.play).toHaveBeenCalledTimes(1);
});

test('native failure is contained and requested never means audible',async()=>{
  const f=fixture();f.play.mockRejectedValueOnce(new Error('resource'));
  expect(await f.requestButtonSound(preference,f.token)).toBe('failed');
  const good=fixture();expect(await good.requestButtonSound(preference,good.token)).toBe('requested');
});

test('old unscoped native module and unscoped requests fail closed',async()=>{
  for(const mode of [true,'async'] as const){
    const old=fixture(true,'ios',mode);
    expect(old.buttonSoundSupported).toBe(false);expect(old.scope).toBeNull();
    expect(await old.requestButtonSound(preference,null)).toBe('unsupported');expect(old.play).not.toHaveBeenCalled();
  }
  const current=fixture();
  expect(await current.requestButtonSound(preference,null)).toBe('suppressed');expect(current.play).not.toHaveBeenCalled();
});

test('a native-accepted pending request carries its opaque scope; synchronous cleanup cancels it before modeled main execution',async()=>{
  const f=fixture(),audibleRequest=jest.fn();let flush!:()=>void;
  // This models the native main queue contract; it does not execute Swift or prove audibility.
  f.play.mockImplementationOnce((_sound:string,_volume:string,token:string)=>new Promise(resolve=>{
    flush=()=>{if(f.currentScope()!==token){resolve('suppressed');return}audibleRequest();resolve('requested')};
  }));
  const pending=f.requestButtonSound(preference,f.token);
  expect(f.play).toHaveBeenCalledWith('wood-tap','quiet',f.token);
  f.scope.close();expect(f.endScope).toHaveBeenCalledWith(f.token);
  expect(f.currentScope()).toBeNull(); // invalidate already applied, before any queue flush.
  const next=f.beginButtonSoundScope();f.scope.close();
  expect(f.currentScope()).toBe(next.token);
  flush();expect(await pending).toBe('suppressed');expect(audibleRequest).not.toHaveBeenCalled();
  expect(await f.requestButtonSound(preference,f.token)).toBe('suppressed');
});

test('ABA native tokens are fresh and old cleanup cannot invalidate a later scope',()=>{
  const f=fixture(),first=f.token;
  f.scope.close();const second=f.beginButtonSoundScope();second.close();const third=f.beginButtonSoundScope();
  expect(new Set([first,second.token,third.token]).size).toBe(3);
  f.scope.close();second.close();expect(f.currentScope()).toBe(third.token);
});
