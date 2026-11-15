jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import AsyncStorage from '@react-native-async-storage/async-storage';
import {clearDraft,loadDraft,resetDraftCache,saveDraft,type StoredDraft} from '../lib/speakingDraft';

const d:StoredDraft={kind:'answer',heard:'들은 말',text:'고친 말',seconds:12,audio:['file:///a.wav'],topicId:'t',question:'Q?'};
beforeEach(async()=>{await AsyncStorage.clear();resetDraftCache()});

test('a saved draft survives a fresh start and is gone after clear',async()=>{
 await saveDraft(d);
 resetDraftCache();
 expect(await loadDraft()).toEqual(d);
 await clearDraft();resetDraftCache();
 expect(await loadDraft()).toBeNull();
});
test('a broken stored draft reads as no draft',async()=>{
 await AsyncStorage.setItem('speaking.draft.v1','{nope');
 expect(await loadDraft()).toBeNull();
 resetDraftCache();await AsyncStorage.setItem('speaking.draft.v1',JSON.stringify({kind:'x'}));
 expect(await loadDraft()).toBeNull();
});
