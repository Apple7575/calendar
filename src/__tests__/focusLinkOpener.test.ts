import React from 'react';
import {WARM_TIMEOUT,warmRender} from './warmRender';
import {holdFocusLink,takeFocusLink} from '../lib/focusLink';

const mockRoutine={data:{bookTimer:{phase:'focus'}} as any,ready:true};
const mockNav:{ready:boolean;isReady:jest.Mock<boolean,[]>;navigate:jest.Mock}={ready:true,isReady:jest.fn(():boolean=>mockNav.ready),navigate:jest.fn()};
const mockUseRoutine=jest.fn(()=>mockRoutine);
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockUseRoutine()}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav}));
const {FocusLinkOpener}=require('../features/routine/FocusLinkOpener');
const renderer=require('react-test-renderer');

beforeAll(()=>warmRender(()=>React.createElement(FocusLinkOpener,{signedIn:true})),WARM_TIMEOUT);
beforeEach(()=>{takeFocusLink();mockNav.ready=true;mockRoutine.ready=true;mockNav.navigate.mockClear()});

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
