// BL-80 (#61, lead: 4th-round stars go into build 57): while focusing, a thought ("look this up", "reply later") is parked as
// one line from the timer menu, and shown when the rest opens and when the run ends, so there is no reason to leave the app.
// Kept on this phone only; never in the routine record, backups, rewards or penalties.
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import AsyncStorage from '@react-native-async-storage/async-storage';
import {PARKING_KEY,PARKING_MAX,PARKING_TEXT_MAX,addParking,openParking,parkingCardLines,parseParking,removeDoneParking,removeParking,startFreshParking,toggleParking,type ParkingNote} from '../lib/focusParking';
import {loadParking,saveParking,parkingNotes,updateParking} from '../lib/focusParkingStore';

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

describe('the rest and study tab views (Diana, design/focus-parking)',()=>{
 const notes=(...done:boolean[]):ParkingNote[]=>done.map((d,i)=>d?{id:'n'+i,text:'줄 '+i,at:i,done:true}:{id:'n'+i,text:'줄 '+i,at:i});
 const ids=(list:ParkingNote[])=>list.map(n=>n.id);
 test('the x removes one line and leaves the others',()=>{
  expect(ids(removeParking(notes(false,true,false),'n1'))).toEqual(['n0','n2']);
 });
 test('a new line after everything was ticked starts a fresh list; open lines stay',()=>{
  expect(startFreshParking(notes(true,true))).toEqual([]);
  expect(ids(startFreshParking(notes(true,false)))).toEqual(['n0','n1']);
 });
 test('the study card shows the first three lines, ticked ones included',()=>{
  expect(ids(parkingCardLines(notes(true,false,false,false,false)))).toEqual(['n0','n1','n2']);
 });
 test('the study card moves on when the first three are all ticked, so an open line is always in view',()=>{
  expect(ids(parkingCardLines(notes(true,true,true,false,false)))).toEqual(['n2','n3','n4']);
  expect(ids(parkingCardLines(notes(true,true,true,true,false,false,false,false)))).toEqual(['n4','n5','n6']);
 });
 test('the study card has no lines when nothing is left open',()=>{
  expect(parkingCardLines(notes(true,true))).toEqual([]);
  expect(parkingCardLines([])).toEqual([]);
 });
});

describe('kept on this phone only',()=>{
 test('saves and loads under its own key',async()=>{
  await saveParking(addParking([],'책 3장 다시','a',5));
  expect(JSON.parse((await AsyncStorage.getItem(PARKING_KEY))!)).toEqual([{id:'a',text:'책 3장 다시',at:5}]);
  expect(parkingNotes()).toEqual([{id:'a',text:'책 3장 다시',at:5}]);
  expect(await loadParking()).toEqual([{id:'a',text:'책 3장 다시',at:5}]);
 });
 test('a change made before the list has loaded keeps what was saved',async()=>{
  jest.resetModules();
  const storage=require('@react-native-async-storage/async-storage');
  await (storage.default??storage).setItem(PARKING_KEY,JSON.stringify([{id:'old',text:'어제 줄',at:1}]));
  const store=require('../lib/focusParkingStore');
  await store.updateParking((list:ParkingNote[])=>addParking(list,'새 줄','new',2));
  expect(store.parkingNotes().map((n:ParkingNote)=>n.id)).toEqual(['old','new']);
 });
 test('a save that fails puts the list back and tells the caller',async()=>{
  await saveParking([]);
  jest.spyOn(AsyncStorage,'setItem').mockRejectedValueOnce(new Error('disk'));
  await expect(updateParking(list=>addParking(list,'못 쓴 줄','x',1))).rejects.toThrow('disk');
  expect(parkingNotes()).toEqual([]);
 });
 test('a read that fails is not taken for an empty list, so the next save cannot wipe the saved lines',async()=>{
  jest.resetModules();
  const mod=require('@react-native-async-storage/async-storage'),storage=mod.default??mod;
  await storage.setItem(PARKING_KEY,JSON.stringify([{id:'old',text:'어제 줄',at:1}]));
  const store=require('../lib/focusParkingStore');
  jest.spyOn(storage,'getItem').mockRejectedValueOnce(new Error('busy'));
  const add=(id:string)=>store.updateParking((list:ParkingNote[])=>addParking(list,'줄 '+id,id,2));
  await expect(add('first')).rejects.toThrow('busy');
  await add('second');
  expect(JSON.parse(await storage.getItem(PARKING_KEY)).map((n:ParkingNote)=>n.id)).toEqual(['old','second']);
 });
 test('when two saves overlap and the first fails, the second line stays',async()=>{
  await saveParking([]);
  jest.spyOn(AsyncStorage,'setItem').mockRejectedValueOnce(new Error('disk'));
  const first=updateParking(list=>addParking(list,'앞 줄','a',1)),second=updateParking(list=>addParking(list,'뒤 줄','b',2));
  await expect(first).rejects.toThrow('disk');
  await second;
  expect(parkingNotes().map(n=>n.id)).toEqual(['b']);
 });
 test('is not part of the routine record or the backup',()=>{
  const read=(f:string)=>require('fs').readFileSync(require('path').join(__dirname,'..',f),'utf8') as string;
  expect(read('lib/routineModel.ts')).not.toContain('parking');
  expect(read('lib/backup.ts')).not.toContain(PARKING_KEY);
 });
});
