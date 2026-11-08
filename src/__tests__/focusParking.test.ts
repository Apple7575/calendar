// BL-80 (#61, lead: 4th-round stars go into build 57): while focusing, a thought ("look this up", "reply later") is parked as
// one line from the timer menu, and shown when the rest opens and when the run ends, so there is no reason to leave the app.
// Kept on this phone only; never in the routine record, backups, rewards or penalties.
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import AsyncStorage from '@react-native-async-storage/async-storage';
import {PARKING_KEY,PARKING_MAX,PARKING_TEXT_MAX,addParking,openParking,parseParking,removeDoneParking,toggleParking} from '../lib/focusParking';
import {loadParking,saveParking,parkingNotes} from '../lib/focusParkingStore';

const at=(h:number,m=0)=>new Date(2026,10,9,h,m).getTime();

describe('the list',()=>{
 test('adds a trimmed line at the end; an empty line adds nothing',()=>{
  const one=addParking([],'  카톡 답하기  ','a',at(9));
  expect(one).toEqual([{id:'a',text:'카톡 답하기',at:at(9)}]);
  expect(addParking(one,'   ','b',at(9,1))).toBe(one);
 });
 test('a line is cut to the limit, and the list keeps the newest when full',()=>{
  expect(addParking([],'가'.repeat(PARKING_TEXT_MAX+20),'a',1)[0].text).toHaveLength(PARKING_TEXT_MAX);
  let list=[] as ReturnType<typeof addParking>;
  for(let i=0;i<PARKING_MAX+3;i++)list=addParking(list,'줄 '+i,'id'+i,i);
  expect(list).toHaveLength(PARKING_MAX);
  expect(list[list.length-1].text).toBe('줄 '+(PARKING_MAX+2));
 });
 test('ticking a line marks it done and ticking again brings it back',()=>{
  const list=addParking([],'단어 찾기','a',1),done=toggleParking(list,'a');
  expect(done[0].done).toBe(true);
  expect(toggleParking(done,'a')[0].done).toBeUndefined();
 });
 test('only open lines are shown; done lines can be cleared',()=>{
  const list=toggleParking(addParking(addParking([],'하나','a',1),'둘','b',2),'a');
  expect(openParking(list).map(n=>n.id)).toEqual(['b']);
  expect(removeDoneParking(list).map(n=>n.id)).toEqual(['b']);
 });
 test('a broken or old saved value reads as an empty list, bad rows are dropped',()=>{
  expect(parseParking(null)).toEqual([]);
  expect(parseParking('{oops')).toEqual([]);
  expect(parseParking(JSON.stringify({a:1}))).toEqual([]);
  expect(parseParking(JSON.stringify([{id:'a',text:'ok',at:1},{id:2,text:'x'},{id:'c',text:'',at:1},{id:'d',text:'y',at:2,done:true}]))).toEqual([{id:'a',text:'ok',at:1},{id:'d',text:'y',at:2,done:true}]);
 });
});

describe('kept on this phone only',()=>{
 test('saves and loads under its own key',async()=>{
  await saveParking(addParking([],'책 3장 다시','a',5));
  expect(JSON.parse((await AsyncStorage.getItem(PARKING_KEY))!)).toEqual([{id:'a',text:'책 3장 다시',at:5}]);
  expect(parkingNotes()).toEqual([{id:'a',text:'책 3장 다시',at:5}]);
  expect(await loadParking()).toEqual([{id:'a',text:'책 3장 다시',at:5}]);
 });
 test('is not part of the routine record or the backup',()=>{
  const read=(f:string)=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8') as string;
  expect(read('lib/routineModel.ts')).not.toContain('parking');
  expect(read('lib/backup.ts')).not.toContain(PARKING_KEY);
 });
});
