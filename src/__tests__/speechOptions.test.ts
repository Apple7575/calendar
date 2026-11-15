// BL-33: one place for the speech settings. v1 is exactly what build 54 sent; v2 adds the hints and the audio mode.
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import fs from 'fs';
import path from 'path';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {DEFAULT_SPEECH_PROFILE,MAX_HINTS,RESTART_MS,SPEAKING_SAMPLE_RATE,speechHints,speechStartOptions} from '../lib/speechOptions';
import {loadSpeechLog,loadSpeechProfile,MAX_ENTRIES,saveSpeechLog,saveSpeechProfile,speechLogLines,type SpeechLogEntry} from '../lib/speechLog';

const installed=(f:string)=>fs.readFileSync(path.join(__dirname,'../../node_modules/expo-speech-recognition',f),'utf8');

describe('the settings',()=>{
 test('record adds persisted pcm recordingOptions only when asked',()=>{
  for(const p of ['v1','v2'] as const){
   expect(speechStartOptions(p,'ko-KR')).not.toHaveProperty('recordingOptions');
   expect(speechStartOptions(p,'ko-KR',[],true).recordingOptions).toEqual({persist:true,outputSampleRate:SPEAKING_SAMPLE_RATE,outputEncoding:'pcmFormatInt16'});
  }
  expect(SPEAKING_SAMPLE_RATE).toBe(8000);
 });
test('v1 is exactly what build 54 sent, and restarted after 300 ms',()=>{
  expect(speechStartOptions('v1','ko-KR',['힌트'])).toEqual({lang:'ko-KR',interimResults:true,continuous:true});
  expect(RESTART_MS.v1).toBe(300);
 });
 test('v2 is the default: dictation hint, punctuation, word hints, mode default, restart after 50 ms',()=>{
  expect(DEFAULT_SPEECH_PROFILE).toBe('v2');
  expect(speechStartOptions('v2','ja-JP',['週末','公園'])).toEqual({
   lang:'ja-JP',interimResults:true,continuous:true,iosTaskHint:'dictation',addsPunctuation:true,
   iosCategory:{category:'playAndRecord',categoryOptions:['defaultToSpeaker','allowBluetooth'],mode:'default'},
   contextualStrings:['週末','公園'],
  });
  expect(RESTART_MS.v2).toBe(50);
 });
 test('no hints, no contextualStrings key; never more than MAX_HINTS',()=>{
  expect(speechStartOptions('v2','ko-KR')).not.toHaveProperty('contextualStrings');
  const many=Array.from({length:40},(_,i)=>'낱말'+i);
  expect((speechStartOptions('v2','ko-KR',many).contextualStrings??[]).length).toBe(MAX_HINTS);
 });
 test('voice processing stays off until a phone has tried it (56.0.1 turns it on after reading the input format)',()=>{
  expect(speechStartOptions('v2','ko-KR')).not.toHaveProperty('iosVoiceProcessingEnabled');
 });
 test('every key and value is one the installed 56.0.1 knows',()=>{
  const types=installed('build/ExpoSpeechRecognitionModule.types.d.ts'),consts=installed('build/constants.d.ts');
  for(const key of ['contextualStrings?:','iosTaskHint?:','addsPunctuation?:','iosCategory?:'])expect(types).toContain(key);
  for(const value of ['readonly dictation: "dictation"','readonly playAndRecord: "playAndRecord"','readonly defaultToSpeaker: "defaultToSpeaker"','readonly allowBluetooth: "allowBluetooth"','readonly default: "default"'])expect(consts).toContain(value);
 });
});

describe('word hints from the question',()=>{
 test('words of 2 to 20 letters, no repeats, punctuation dropped, question first then topic',()=>{
  expect(speechHints('AI 시대에 개발자의 역할은? 개발자의 역할','면접 연습')).toEqual(['AI','시대에','개발자의','역할은','역할','면접','연습']);
 });
 test('Japanese punctuation splits too; empty and missing text give nothing',()=>{
  expect(speechHints('週末は、何をしますか？')).toEqual(['週末は','何をしますか']);
  expect(speechHints(undefined,null,'','가')).toEqual([]);
 });
});

describe('the timing log (no words kept)',()=>{
 const entry=(over:Partial<SpeechLogEntry>={}):SpeechLogEntry=>({at:'2026-11-14T10:00:00.000Z',profile:'v2',lang:'ko-KR',restarts:2,gapsMs:[100,200],firstAudioMs:400,seconds:130,chars:500,...over});
 beforeEach(()=>AsyncStorage.clear());
 test('the chosen setting is kept; anything else reads as the default',async()=>{
  expect(await loadSpeechProfile()).toBe('v2');
  await saveSpeechProfile('v1');expect(await loadSpeechProfile()).toBe('v1');
  await AsyncStorage.setItem('speech.profile','v9');expect(await loadSpeechProfile()).toBe('v2');
 });
 test('keeps the last entries only, and drops broken ones',async()=>{
  for(let i=0;i<MAX_ENTRIES+5;i++)await saveSpeechLog(entry({chars:i}));
  const list=await loadSpeechLog();
  expect(list).toHaveLength(MAX_ENTRIES);expect(list[0].chars).toBe(5);
  await AsyncStorage.setItem('speech.gapLog',JSON.stringify([entry(),{at:1},null,'x']));
  expect(await loadSpeechLog()).toHaveLength(1);
  await AsyncStorage.setItem('speech.gapLog','{not json');
  expect(await loadSpeechLog()).toEqual([]);
 });
 test('one summary line per setting, to paste for the PM',()=>{
  expect(speechLogLines([entry(),entry({gapsMs:[300],firstAudioMs:null,seconds:50,chars:520}),entry({profile:'v1',restarts:0,gapsMs:[],firstAudioMs:null,seconds:61,chars:10})])).toEqual([
   '말하기 v2: 2회 · 3분 0초 · 다시 시작 4번 · 틈 평균 200ms(최대 300ms) · 첫 소리 400ms · 1,020자',
   '말하기 v1: 1회 · 1분 1초 · 다시 시작 0번 · 틈 잴 수 없음 · 첫 소리 잴 수 없음 · 10자',
  ]);
  expect(speechLogLines([])).toEqual([]);
 });
});
