jest.mock('../lib/supabase', () => ({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('../lib/focusNoise', () => ({playbackAudioMode:() => ({}),setRadioKeepsAudioAlive:jest.fn()}));
jest.mock('../lib/remoteStudyAudio', () => ({cachedRemoteAudio:jest.fn(async () => null)}));
jest.mock('../lib/studyAudio', () => ({resolveStudyAudio:jest.fn(() => 59)}));
jest.mock('expo-av', () => ({Audio:{
  setAudioModeAsync:jest.fn(async () => {}),
  Sound:{createAsync:jest.fn(async () => ({sound:{
    setOnPlaybackStatusUpdate:jest.fn(),playAsync:jest.fn(async () => {}),pauseAsync:jest.fn(async () => {}),
    unloadAsync:jest.fn(async () => {}),setRateAsync:jest.fn(async () => {}),
  }}))},
}}));

import AsyncStorage from '@react-native-async-storage/async-storage';
import {startRadio, pauseRadio, resumeRadio, stopRadio, radioState} from '../lib/commuteRadioPlayer';
import {startLongRadio, seekLongRadio, pauseLongRadio, resumeLongRadio, stopLongRadio, longRadioState} from '../lib/longRadioPlayer';
import {makeBackup, openBackup} from '../lib/routineBackup';
import {routineStreak} from '../lib/routineActivity';
import {normalizeNote} from '../lib/japaneseDeck';
import {AUDIT_DAY as DAY, AUDIT_NOW as NOW, AUDIT_OWNER as OWNER, build59Record, jsonCopy} from './build59DataSafety.fixture';

afterEach(async () => {await stopRadio(); await stopLongRadio(); jest.restoreAllMocks();});

test('commute and long radio playback change no routine record, backup, rescue or AsyncStorage value', async () => {
  const writes = jest.spyOn(AsyncStorage, 'setItem'), merges = jest.spyOn(AsyncStorage, 'mergeItem'), multi = jest.spyOn(AsyncStorage, 'multiSet');
  writes.mockClear(); merges.mockClear(); multi.mockClear();
  const data = build59Record(), before = jsonCopy(data), streak = routineStreak(data, DAY);
  const steps = [{wordId:data.words[0].id,noteId:'audit-note',kind:'word' as const,front:'一'}];
  const notes = new Map([['audit-note',normalizeNote({ID:'audit-note',Word:'一',Word_Meaning:'하나'},0)]]);
  await startRadio(steps, notes, 59);
  expect(radioState()).toMatchObject({status:'playing',index:0,total:1});
  await pauseRadio(); expect(radioState().status).toBe('paused');
  await resumeRadio(); expect(radioState().status).toBe('playing');
  await stopRadio(); expect(radioState()).toMatchObject({status:'idle',total:0});

  const sentences = [{id:1,ja:'一'},{id:2,ja:'二'}];
  await startLongRadio(sentences, () => ({source:59}), 0, 59);
  expect(longRadioState()).toMatchObject({status:'playing',index:0,total:2});
  await seekLongRadio(1); expect(longRadioState().index).toBe(1);
  await pauseLongRadio(); expect(longRadioState().status).toBe('paused');
  await resumeLongRadio(); expect(longRadioState().status).toBe('playing');
  const restored = openBackup(jsonCopy(makeBackup(data, OWNER)), OWNER, NOW).data;
  expect(restored).toEqual(before);
  expect(routineStreak(restored, DAY)).toEqual(streak);
  await stopLongRadio(); expect(longRadioState()).toMatchObject({status:'idle',total:0});
  expect(data).toEqual(before);
  expect(writes).not.toHaveBeenCalled(); expect(merges).not.toHaveBeenCalled(); expect(multi).not.toHaveBeenCalled();
});
