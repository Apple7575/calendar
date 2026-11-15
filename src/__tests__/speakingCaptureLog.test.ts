// BL-33: each answer passes the question words as hints and leaves one timing line (no words), whichever way it ends.
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
const mockStats={restarts:1,gapsMs:[120],firstAudioMs:300,seconds:65};
let mockStopped:((r:'denied'|'silent'|'failed')=>void)|undefined;
const mockStart=jest.fn(async(_onText:unknown,onStopped:(r:'denied'|'silent'|'failed')=>void,_lang:string,_setup:unknown)=>{
 mockStopped=onStopped;
 return {stats:()=>mockStats,text:()=>'들은 말',audioUris:()=>['file:///a.wav'],stop:jest.fn(async()=>'들은 말 전부')};
});
jest.mock('../lib/stt',()=>({isLiveSttAvailable:()=>true,startContinuousLive:(...a:any[])=>(mockStart as any)(...a)}));
import AsyncStorage from '@react-native-async-storage/async-storage';
import {startSpeakingCapture} from '../lib/speakingCapture';
import {loadSpeechLog,saveSpeechProfile} from '../lib/speechLog';

beforeEach(async()=>{await AsyncStorage.clear();mockStart.mockClear();mockStopped=undefined});

test('stopping by hand: hints from the question and topic, one line with the setting and the letter count',async()=>{
 const stop=await startSpeakingCapture('answer','ko-KR',()=>{},()=>{},{question:'요즘 가장 재미있는 공부는?',topic:'면접 연습'});
 expect(mockStart.mock.calls[0][3]).toEqual({profile:'v2',hints:['요즘','가장','재미있는','공부는','면접','연습'],record:false});
 await expect(stop()).resolves.toEqual({text:'들은 말 전부',audio:['file:///a.wav']});
 expect(mockStart.mock.calls[0][3]).toMatchObject({record:false});
 await stop();
 const log=await loadSpeechLog();
 expect(log).toHaveLength(1);
 expect(log[0]).toMatchObject({...mockStats,profile:'v2',lang:'ko-KR',chars:5}); // 들은말전부: spaces not counted
 expect(JSON.stringify(log)).not.toContain('들은');
});

test('stopping by itself (silent) logs once too, with the chosen v1 setting',async()=>{
 await saveSpeechProfile('v1');
 const onStopped=jest.fn();
 await startSpeakingCapture('followUp','ja-JP',()=>{},onStopped);
 expect(mockStart.mock.calls[0][3]).toEqual({profile:'v1',hints:[],record:false});
 mockStopped!('silent');
 expect(onStopped).toHaveBeenCalledWith('silent');
 await new Promise(r=>setTimeout(r,0));
 const log=await loadSpeechLog();
 expect(log).toHaveLength(1);
 expect(log[0]).toMatchObject({profile:'v1',lang:'ja-JP',chars:3});
});

test('punctuation from v2 does not make the letter count longer (Felix review)',async()=>{
 mockStart.mockImplementationOnce(async(_o:unknown,onStopped:any)=>{mockStopped=onStopped;return {stats:()=>mockStats,text:()=>'들은 말' as const,audioUris:()=>[],stop:jest.fn(async()=>'네, 좋아요! 그렇게 할게요.')}});
 const stop=await startSpeakingCapture('answer','ko-KR',()=>{},()=>{});
 await stop();
 await new Promise(r=>setTimeout(r,0));
 expect((await loadSpeechLog()).at(-1)!.chars).toBe(10); // 네좋아요그렇게할게요
});

test('record option is passed on to the listener',async()=>{
 await startSpeakingCapture('answer','ko-KR',()=>{},()=>{},{},{record:true});
 expect(mockStart.mock.calls[0][3]).toMatchObject({record:true});
});
