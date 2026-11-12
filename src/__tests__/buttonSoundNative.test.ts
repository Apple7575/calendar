const preference={soundId:'wood-tap',volume:'quiet'};
function fixture(supported=true,platform='ios'){
  const play=jest.fn().mockResolvedValue('requested'),state={currentState:'active'};
  jest.resetModules();
  jest.doMock('react-native',()=>({AppState:state,Platform:{OS:platform}}));
  jest.doMock('expo-modules-core',()=>({requireOptionalNativeModule:()=>supported?{play}:null}));
  return {...require('../lib/buttonSoundNative'),play,state};
}

test('off and unsupported never reach a native playback method',async()=>{
  const ready=fixture();expect(await ready.requestButtonSound({...preference,soundId:null})).toBe('suppressed');expect(ready.play).not.toHaveBeenCalled();
  for(const [supported,platform] of [[false,'ios'],[true,'web']] as const){
    const f=fixture(supported,platform);expect(f.buttonSoundSupported).toBe(false);
    expect(await f.requestButtonSound(preference)).toBe('unsupported');expect(f.play).not.toHaveBeenCalled();
  }
});

test('background and invalid input fail closed',async()=>{
  const f=fixture();f.state.currentState='background';
  expect(await f.requestButtonSound(preference)).toBe('suppressed');f.state.currentState='active';
  expect(await f.requestButtonSound({...preference,soundId:'external'})).toBe('suppressed');expect(f.play).not.toHaveBeenCalled();
});

test('sound-only duplicate throttle never queues delayed replays',async()=>{
  const f=fixture();let finish!:(value:string)=>void;
  f.play.mockImplementationOnce(()=>new Promise(resolve=>{finish=resolve}));
  const first=f.requestButtonSound(preference);
  expect(await f.requestButtonSound(preference)).toBe('suppressed');
  finish('requested');expect(await first).toBe('requested');
  expect(await f.requestButtonSound(preference)).toBe('suppressed');expect(f.play).toHaveBeenCalledTimes(1);
});

test('native failure is contained and requested never means audible',async()=>{
  const f=fixture();f.play.mockRejectedValueOnce(new Error('resource'));
  expect(await f.requestButtonSound(preference)).toBe('failed');
  const good=fixture();expect(await good.requestButtonSound(preference)).toBe('requested');
});
