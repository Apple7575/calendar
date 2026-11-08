import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {RoutineProvider,useRoutine} from '../features/routine/RoutineProvider';
import {addDeck,emptyData} from '../lib/routineModel';
import {getScreenTimeStatus} from '../lib/screenTime';
jest.mock('../lib/breakAlarm',()=>({breakAlarmAt:()=>null,syncBreakAlarm:async()=>true,prepareBreakAlarm:async()=>null}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('react-native',()=>({AppState:{currentState:'active',addEventListener:()=>({remove:jest.fn()})}}));
jest.mock('../lib/screenTime',()=>({getScreenTimeStatus:jest.fn(async()=>null),syncRoutineRewards:jest.fn(async()=>{}),syncFocusWindow:jest.fn(async()=>{})}));
jest.mock('../lib/deckCloud',()=>({receiveDecks:async()=>[]}));
jest.mock('../lib/learningCloud',()=>({receiveLearningSummaries:async()=>[]}));
jest.mock('../lib/supabase',()=>({supabase:{}}));
const renderer=require('react-test-renderer');

/** S1-08: the app opens a saved record with one broken line, keeps that line aside and the whole old record once more. */
const key='routine.v1.local-user';
let value:ReturnType<typeof useRoutine>|undefined;
function Probe(){value=useRoutine();return null;}
beforeEach(async()=>{await AsyncStorage.clear();(getScreenTimeStatus as jest.Mock).mockResolvedValue(null);(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;});

async function open(){
 let tree:any;await renderer.act(async()=>{tree=renderer.create(React.createElement(RoutineProvider,{userId:'local-user',children:React.createElement(Probe)}));});
 return tree;
}

test('a saved record with one broken word opens, and the broken word is kept aside',async()=>{
 const d=addDeck(emptyData(),'단어',[{front:'一',back:'1'},{front:'二',back:'2'}],'d');d.words[0]={...d.words[0],card:{...d.words[0].card,due:'?'}};
 const raw=JSON.stringify(d);await AsyncStorage.setItem(key,raw);
 const tree=await open();
 expect(value!.error).toBeNull();expect(value!.ready).toBe(true);
 expect(value!.data.words.map(w=>w.front)).toEqual(['二']);expect(value!.data.setAside!.map(r=>r.where)).toEqual(['words[0]']);
 const stored=JSON.parse((await AsyncStorage.getItem(key))!);expect(stored.setAside).toHaveLength(1);expect(stored.words).toHaveLength(1);
 expect(await AsyncStorage.getItem(`${key}.before-safe-load`)).toBe(raw);
 await renderer.act(async()=>{tree.unmount();});
});

test('a sound saved record opens as before and leaves no extra copy',async()=>{
 const d=addDeck(emptyData(),'단어',[{front:'一',back:'1'}],'d');await AsyncStorage.setItem(key,JSON.stringify(d));
 const tree=await open();
 expect(value!.ready).toBe(true);expect(value!.data.words).toHaveLength(1);expect(value!.data.setAside).toBeUndefined();
 expect(await AsyncStorage.getItem(`${key}.before-safe-load`)).toBeNull();
 await renderer.act(async()=>{tree.unmount();});
});

test('a record that is not routine data still shows the load error',async()=>{
 await AsyncStorage.setItem(key,JSON.stringify({version:7}));
 const tree=await open();
 expect(value!.ready).toBe(false);expect(value!.error).toBeTruthy();
 await renderer.act(async()=>{tree.unmount();});
});
