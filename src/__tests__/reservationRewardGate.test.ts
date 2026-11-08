import React from 'react';
import {WARM_TIMEOUT,warmRender} from './warmRender';

/** S1-10: the reservation bonus is shown once, right after it is paid, and never over another flow. */
const now=Date.now();
const mockRoutine:{data:any;ready:boolean;dayKey:string}={data:{version:1,words:[],decks:[],days:{},newLimit:10,studyReservations:[]},ready:true,dayKey:'2026-11-08'};
const mockNav={route:'FocusTimer',isReady:()=>true,getRootState:()=>({index:0,routes:[{name:mockNav.route}]}),navigate:jest.fn(),addListener:jest.fn(()=>()=>{})};
jest.mock('./../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
jest.mock('../lib/studyReservationAlarm',()=>({syncNextStudyAlarm:jest.fn(async()=>true)}));
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock')); // BL-45: NextStudyGate reads the lock-screen subject switch
jest.mock('@react-navigation/native',()=>{const React=require('react');return {NavigationContainerRefContext:React.createContext(null)};});
const {NavigationContainerRefContext}=require('@react-navigation/native');
const {NextStudyGate}=require('../features/routine/NextStudyGate');
const {markRewardShown,resetRewardShown}=require('../lib/rewardMoments');
const renderer=require('react-test-renderer');
const tree=()=>React.createElement(NavigationContainerRefContext.Provider,{value:mockNav},React.createElement(NextStudyGate));
const row=(id:string,rewardedAt?:number)=>({id,subject:'전기기사',askedAt:now-20*60000,choice:'10m',answeredAt:now-20*60000,at:now-10*60000,...(rewardedAt===undefined?{}:{rewardedAt})});

beforeAll(()=>warmRender(tree),WARM_TIMEOUT);
beforeEach(()=>{mockNav.navigate.mockClear();mockNav.route='FocusTimer';resetRewardShown();});
async function mount(rows:object[]){
 mockRoutine.data={...mockRoutine.data,studyReservations:rows};
 let t:any;await renderer.act(async()=>{t=renderer.create(tree())});
 return t;
}

test('a reservation just paid opens the reward once, with 5 minutes and no money',async()=>{
 const t=await mount([row('r1',now-5000)]);
 expect(mockNav.navigate).toHaveBeenCalledTimes(1);
 expect(mockNav.navigate).toHaveBeenCalledWith('EarnedReward',{id:'reservation-r1',kind:'reservation',minutes:5,cash:0,cashEnabled:false,quantity:1});
 await renderer.act(async()=>t.update(tree()));
 expect(mockNav.navigate).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>t.unmount());
});
test('an older payment or an unpaid reservation shows nothing',async()=>{
 const t=await mount([row('old',now-10*60000),row('r2')]);
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>t.unmount());
});
test('it does not open over another flow',async()=>{
 mockNav.route='RoutineMorning';
 const t=await mount([row('r3',now-5000)]);
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>t.unmount());
});
test('right after another reward screen (the plan one at the start) it stays quiet; the minutes are still in the wallet',async()=>{
 markRewardShown(now-30000);
 const t=await mount([row('r4',now-5000)]);
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>t.update(tree()));
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>t.unmount());
});
