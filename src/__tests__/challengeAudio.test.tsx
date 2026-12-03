import React from 'react';
import {useChallengeAudio} from '../features/challenge/useChallengeAudio';

const mockStop=jest.fn(async()=>{});
const mockDiscard=jest.fn(async(_uri:string)=>{});
const mockPermission=jest.fn(async()=>({granted:true}));
const mockCreate=jest.fn(async()=>({recording:{stopAndUnloadAsync:mockStop,getURI:()=> 'file:///session.m4a'}}));

jest.mock('expo-av',()=>({Audio:{
 requestPermissionsAsync:()=>mockPermission(),setAudioModeAsync:async()=>{},
 Recording:{createAsync:()=>mockCreate()},RecordingOptionsPresets:{HIGH_QUALITY:{}},
}}));
jest.mock('@react-navigation/native',()=>({useFocusEffect:(effect:()=>void)=>require('react').useEffect(effect,[effect])}));
jest.mock('../lib/focusNoise',()=>({playbackAudioMode:()=>({allowsRecordingIOS:false})}));
jest.mock('../features/challenge/challengeAudioFile',()=>({deleteAudioFile:(uri:string)=>mockDiscard(uri)}));

const renderer=require('react-test-renderer');
let audio:ReturnType<typeof useChallengeAudio>,tree:any;
function Probe(){audio=useChallengeAudio();return null}
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(async()=>{jest.clearAllMocks();await renderer.act(async()=>{tree=renderer.create(<Probe/>)})});
afterEach(async()=>{if(tree)await renderer.act(async()=>tree.unmount());tree=undefined});

test('requests permission, records, and can discard the local draft',async()=>{
 await renderer.act(async()=>{await audio.start()});
 expect(audio.phase).toBe('recording');
 expect(mockPermission).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>{await audio.finish()});
 expect(mockStop).toHaveBeenCalledTimes(1);
 expect(audio.draft).toBe('file:///session.m4a');
 await renderer.act(async()=>{audio.discardDraft()});
 expect(audio.draft).toBeUndefined();
 expect(mockDiscard).toHaveBeenCalledWith('file:///session.m4a');
});

test('releases an active recording when the practice screen unmounts',async()=>{
 await renderer.act(async()=>{await audio.start()});
 await renderer.act(async()=>tree.unmount());
 tree=undefined;
 expect(mockStop).toHaveBeenCalledTimes(1);
 expect(mockDiscard).toHaveBeenCalledWith('file:///session.m4a');
});
