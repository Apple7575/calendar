const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(key:string)=>mockStore.get(key)??null),setItem:jest.fn(async(key:string,value:string)=>{mockStore.set(key,value)})}));
import {DEFAULT_HOME_BOOKMARKS,HOME_BOOKMARK_KEY,loadHomeBookmarks,normalizeHomeBookmarks,parseHomeBookmarks,saveHomeBookmarks} from '../lib/homeBookmarks';
beforeEach(()=>mockStore.clear());
test('absent or malformed preferences use defaults without rewriting anything',async()=>{
 expect(await loadHomeBookmarks()).toEqual(DEFAULT_HOME_BOOKMARKS);
 expect(parseHomeBookmarks('{broken')).toEqual(DEFAULT_HOME_BOOKMARKS);
 expect(normalizeHomeBookmarks({ids:['words']})).toEqual(DEFAULT_HOME_BOOKMARKS);
 expect(mockStore.size).toBe(0);
});
test('duplicates, recommendation and invalid IDs cannot enter the optional rail',()=>{
 expect(normalizeHomeBookmarks(['words','words','recommend','bad',null,'radio'])).toEqual(['words','radio']);
 expect(normalizeHomeBookmarks(['words','writing','radio','morning','evening'])).toEqual(['words','writing','radio','morning']);
});
test('empty is intentional: recommendation remains the fixed UI tab',async()=>{
 await saveHomeBookmarks([]);expect(await loadHomeBookmarks()).toEqual([]);
 expect(mockStore.get(HOME_BOOKMARK_KEY)).toBe('[]');
});
test('order survives reload using only its isolated presentation key',async()=>{
 mockStore.set('routine.animal.character.v1','C17');
 await saveHomeBookmarks(['radio','words']);expect(await loadHomeBookmarks()).toEqual(['radio','words']);
 expect(mockStore.get('routine.animal.character.v1')).toBe('C17');
});
