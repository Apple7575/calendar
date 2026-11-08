// BL-45 (Sophie, by felix): hide the subject on the Lock Screen card. Device-only switch, off by default.
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import AsyncStorage from '@react-native-async-storage/async-storage';
import {HIDE_LOCK_SUBJECT_KEY,hideLockSubject,loadHideLockSubject,onHideLockSubject,resetHideLockSubjectForTest,setHideLockSubject} from '../lib/lockScreenSubject';
import {HIDDEN_SUBJECT,focusActivityState} from '../lib/focusActivity';
import {emptyData} from '../lib/routineModel';
import type {BookTimer} from '../lib/bookStudy';

beforeEach(async()=>{resetHideLockSubjectForTest();await AsyncStorage.clear()});
const at=1_700_000_000_000;
const timer:BookTimer={id:'t',subject:'전기기사 실기',startedAt:new Date(at).toISOString(),phase:'focus',endsAt:at+60000,remaining:60,running:true};

test('off by default, and anything but "on" reads as off',async()=>{
 expect(hideLockSubject()).toBe(false);
 expect(await loadHideLockSubject()).toBe(false);
 resetHideLockSubjectForTest();await AsyncStorage.setItem(HIDE_LOCK_SUBJECT_KEY,'yes');
 expect(await loadHideLockSubject()).toBe(false);
});
test('the switch is kept on this device and tells whoever listens',async()=>{
 const heard:boolean[]=[];onHideLockSubject(v=>heard.push(v));
 await setHideLockSubject(true);
 expect(await AsyncStorage.getItem(HIDE_LOCK_SUBJECT_KEY)).toBe('on');
 resetHideLockSubjectForTest();
 expect(await loadHideLockSubject()).toBe(true);
 expect(heard).toEqual([true]);
});
test('a switch pressed while the saved value is still loading wins',async()=>{
 await AsyncStorage.setItem(HIDE_LOCK_SUBJECT_KEY,'off');resetHideLockSubjectForTest();
 const loading=loadHideLockSubject();
 await setHideLockSubject(true);
 expect(await loading).toBe(true);
 expect(hideLockSubject()).toBe(true);
});
test('hidden, the card says "집중 공부"; everything else on the card stays',()=>{
 const shown=focusActivityState({...emptyData(),bookTimer:timer},at)!,hidden=focusActivityState({...emptyData(),bookTimer:timer},at,{hideSubject:true})!;
 expect(shown.subject).toBe('전기기사 실기');
 expect(hidden.subject).toBe(HIDDEN_SUBJECT);
 expect({...hidden,subject:''}).toEqual({...shown,subject:''});
});
