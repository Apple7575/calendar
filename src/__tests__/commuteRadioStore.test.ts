jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import AsyncStorage from '@react-native-async-storage/async-storage';
import {COMMUTE_RADIO_PREFS_KEY,addBadAudio,badAudioNoteIds,commuteRadioPrefs,loadCommuteRadioPrefs,parseCommuteRadioPrefs,removeBadAudio,resetCommuteRadioPrefsForTest,setCommuteRadioDeck} from '../lib/commuteRadioStore';

/** #JHKTB / #HC56U: the word radio remembers filtered-audio words and the chosen deck on the device only. */
const stored=async()=>JSON.parse((await AsyncStorage.getItem(COMMUTE_RADIO_PREFS_KEY))??'null');
beforeEach(async()=>{await AsyncStorage.clear();resetCommuteRadioPrefsForTest({},false);});

test('filtered words keep note id, word id, spelling and time, newest first, and survive a restart',async()=>{
 await addBadAudio({noteId:'n1',wordId:'w1',front:'会社',meaning:'회사'},new Date('2026-11-20T01:00:00Z'));
 await addBadAudio({noteId:'n2',wordId:'w2',front:'学校'},new Date('2026-11-20T02:00:00Z'));
 expect(commuteRadioPrefs().badAudio).toEqual([
  {noteId:'n2',wordId:'w2',front:'学校',at:'2026-11-20T02:00:00.000Z'},
  {noteId:'n1',wordId:'w1',front:'会社',meaning:'회사',at:'2026-11-20T01:00:00.000Z'},
 ]);
 expect([...badAudioNoteIds(commuteRadioPrefs())].sort()).toEqual(['n1','n2']);
 expect((await stored()).badAudio).toHaveLength(2);
 resetCommuteRadioPrefsForTest({},false);expect(commuteRadioPrefs().badAudio).toEqual([]);
 await loadCommuteRadioPrefs();
 expect(commuteRadioPrefs().badAudio.map(b=>b.noteId)).toEqual(['n2','n1']);
});

test('filtering the same word twice keeps the first time; putting it back removes it',async()=>{
 await addBadAudio({noteId:'n1',wordId:'w1',front:'会社'},new Date('2026-11-20T01:00:00Z'));
 await addBadAudio({noteId:'n1',wordId:'w1',front:'会社'},new Date('2026-11-21T01:00:00Z'));
 expect(commuteRadioPrefs().badAudio).toEqual([{noteId:'n1',wordId:'w1',front:'会社',at:'2026-11-20T01:00:00.000Z'}]);
 await removeBadAudio('n1');await removeBadAudio('missing');
 expect(commuteRadioPrefs().badAudio).toEqual([]);expect((await stored()).badAudio).toEqual([]);
});

test('the chosen deck is remembered; unknown decks are ignored',async()=>{
 expect(commuteRadioPrefs().deck).toBe('today');
 await setCommuteRadioDeck('wrong');await setCommuteRadioDeck('nope' as any);
 expect(commuteRadioPrefs().deck).toBe('wrong');expect((await stored()).deck).toBe('wrong');
 resetCommuteRadioPrefsForTest({},false);await loadCommuteRadioPrefs();
 expect(commuteRadioPrefs().deck).toBe('wrong');
});

test('a tap before the saved list is read does not wipe the saved list',async()=>{
 await AsyncStorage.setItem(COMMUTE_RADIO_PREFS_KEY,JSON.stringify({deck:'stale',badAudio:[{noteId:'old',wordId:'w0',front:'古い',at:'2026-11-01T00:00:00.000Z'}]}));
 await addBadAudio({noteId:'n1',wordId:'w1',front:'会社'},new Date('2026-11-20T01:00:00Z'));
 expect(commuteRadioPrefs().badAudio.map(b=>b.noteId)).toEqual(['n1','old']);expect(commuteRadioPrefs().deck).toBe('stale');
 expect((await stored()).badAudio.map((b:any)=>b.noteId)).toEqual(['n1','old']);
});

test('broken saved values fall back to defaults',async()=>{
 expect(parseCommuteRadioPrefs(null)).toEqual({deck:'today',badAudio:[]});
 expect(parseCommuteRadioPrefs({deck:'x',badAudio:[{noteId:'a'},{noteId:'a'},{front:'no id'},7,null]})).toEqual({deck:'today',badAudio:[{noteId:'a',wordId:'',front:'',at:''}]});
 await AsyncStorage.setItem(COMMUTE_RADIO_PREFS_KEY,'{not json');
 await loadCommuteRadioPrefs();
 expect(commuteRadioPrefs()).toEqual({deck:'today',badAudio:[]});
});
