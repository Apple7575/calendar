import React from 'react';
import {WARM_TIMEOUT,warmRender} from './warmRender';
import {holdFocusLink,takeFocusLink} from '../lib/focusLink';
import {emptyData} from '../lib/routineModel';
import {claimFocusPlan} from '../lib/focusRamp';
import {startBookTimer} from '../lib/bookStudy';

// A run that started a minute ago: the flow is in 'study', so the link opens the big timer.
const at=Date.now()-60000;
const studying=startBookTimer(claimFocusPlan(emptyData(),'plan','수능','기출 1번',at),'t','수능',at,120,'output');
const mockRoutine={data:studying,ready:true};
type MockNav={ready:boolean;routes:string[];isReady:jest.Mock<boolean,[]>;getRootState:jest.Mock;navigate:jest.Mock;dispatch:jest.Mock};
const mockNav:MockNav={ready:true,routes:['Main'],isReady:jest.fn(():boolean=>mockNav.ready),getRootState:jest.fn(()=>({index:mockNav.routes.length-1,routes:mockNav.routes.map(name=>({name}))})),navigate:jest.fn(),dispatch:jest.fn()};
const mockUseRoutine=jest.fn(()=>mockRoutine);
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockUseRoutine()}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav,StackActions:{popTo:(name:string)=>({type:'POP_TO',payload:{name}})}}));
const {FocusLinkOpener}=require('../features/routine/FocusLinkOpener');
const renderer=require('react-test-renderer');

beforeAll(()=>warmRender(()=>React.createElement(FocusLinkOpener,{signedIn:true})),WARM_TIMEOUT);
beforeEach(()=>{takeFocusLink();mockNav.ready=true;mockNav.routes=['Main'];mockRoutine.ready=true;mockNav.navigate.mockClear();mockNav.dispatch.mockClear()});

async function mount(signedIn=true){
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(FocusLinkOpener,{signedIn}))});
 return tree;
}

test('a link already waiting opens the big timer as soon as the opener mounts',async()=>{
 holdFocusLink('calendarapp://focus');
 const tree=await mount();
 expect(mockNav.navigate).toHaveBeenCalledWith('FocusTimer');
 await renderer.act(async()=>tree.unmount());
});

test('a link while the app is open opens at once',async()=>{
 const tree=await mount();
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>{holdFocusLink('calendarapp://focus')});
 expect(mockNav.navigate).toHaveBeenCalledTimes(1);
 await renderer.act(async()=>tree.unmount());
});

test('the timer under the photo screen is popped back to with the same stack action screens use',async()=>{
 mockNav.routes=['Main','FocusTimer','HandwritingCamera'];
 holdFocusLink('calendarapp://focus');
 const tree=await mount();
 expect(mockNav.dispatch).toHaveBeenCalledWith({type:'POP_TO',payload:{name:'FocusTimer'}});
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('already on the timer, nothing moves',async()=>{
 mockNav.routes=['Main','FocusTimer'];
 holdFocusLink('calendarapp://focus');
 const tree=await mount();
 expect(mockNav.dispatch).not.toHaveBeenCalled();
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('waits for the navigator, then opens once',async()=>{
 jest.useFakeTimers();
 try{
  mockNav.ready=false;
  holdFocusLink('calendarapp://focus');
  const tree=await mount();
  expect(mockNav.navigate).not.toHaveBeenCalled();
  mockNav.ready=true;
  await renderer.act(async()=>{jest.advanceTimersByTime(300)});
  expect(mockNav.navigate).toHaveBeenCalledTimes(1);
  await renderer.act(async()=>{jest.advanceTimersByTime(3000)});
  expect(mockNav.navigate).toHaveBeenCalledTimes(1);
  await renderer.act(async()=>tree.unmount());
 }finally{jest.useRealTimers()}
});

test('signed out it keeps the link without polling',async()=>{
 jest.useFakeTimers();
 try{
  holdFocusLink('calendarapp://focus');
  const tree=await mount(false);
  const renders=mockUseRoutine.mock.calls.length;
  await renderer.act(async()=>{jest.advanceTimersByTime(5000)});
  // no retry ticks: nothing re-rendered while waiting on the login screen
  expect(mockUseRoutine.mock.calls.length).toBe(renders);
  expect(mockNav.navigate).not.toHaveBeenCalled();
  await renderer.act(async()=>tree.update(React.createElement(FocusLinkOpener,{signedIn:true})));
  expect(mockNav.navigate).toHaveBeenCalledWith('FocusTimer');
  await renderer.act(async()=>tree.unmount());
 }finally{jest.useRealTimers()}
});
