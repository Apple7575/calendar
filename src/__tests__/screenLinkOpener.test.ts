import React from 'react';
import {WARM_TIMEOUT,warmRender} from './warmRender';
import {holdScreenLink,takeScreenLink} from '../lib/screenLink';

const mockRoutine={ready:true};
type MockNav={ready:boolean;routes:string[];isReady:jest.Mock<boolean,[]>;getRootState:jest.Mock;navigate:jest.Mock;dispatch:jest.Mock};
const mockNav:MockNav={ready:true,routes:['Main'],isReady:jest.fn(():boolean=>mockNav.ready),getRootState:jest.fn(()=>({index:mockNav.routes.length-1,routes:mockNav.routes.map(name=>({name}))})),navigate:jest.fn(),dispatch:jest.fn()};
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>mockRoutine}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>mockNav,StackActions:{popTo:(name:string,params?:object)=>({type:'POP_TO',payload:{name,params}}),push:(name:string,params?:object)=>({type:'PUSH',payload:{name,params}})}}));
const {ScreenLinkOpener}=require('../features/routine/ScreenLinkOpener');
const renderer=require('react-test-renderer');

beforeAll(()=>warmRender(()=>React.createElement(ScreenLinkOpener,{signedIn:true})),WARM_TIMEOUT);
beforeEach(()=>{takeScreenLink();mockNav.ready=true;mockNav.routes=['Main'];mockRoutine.ready=true;mockNav.navigate.mockClear();mockNav.dispatch.mockClear()});

async function mount(signedIn=true){
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(ScreenLinkOpener,{signedIn}))});
 return tree;
}

test('a link already waiting opens as soon as the opener mounts',async()=>{
 holdScreenLink('calendarapp://today');
 const tree=await mount();
 expect(mockNav.navigate).toHaveBeenCalledWith('Main',{screen:'Today'});
 await renderer.act(async()=>tree.unmount());
});

test('a link while the app is open opens at once',async()=>{
 const tree=await mount();
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>{holdScreenLink('calendarapp://routine?slot=evening')});
 expect(mockNav.navigate).toHaveBeenCalledWith('GuidedRoutine',{slot:'evening'});
 await renderer.act(async()=>tree.unmount());
});

test('a screen further down is popped back to with the same stack action screens use',async()=>{
 mockNav.routes=['Main','RoutineWorkout'];
 holdScreenLink('calendarapp://today');
 const tree=await mount();
 expect(mockNav.dispatch).toHaveBeenCalledWith({type:'POP_TO',payload:{name:'Main',params:{screen:'Today'}}});
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('signed out: the link waits and nothing moves',async()=>{
 holdScreenLink('calendarapp://diary');
 const tree=await mount(false);
 expect(mockNav.navigate).not.toHaveBeenCalled();
 expect(mockNav.dispatch).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
});

test('the big timer on top: the link is used up and nothing moves (decision #33)',async()=>{
 mockNav.routes=['Main','BookStudy','FocusTimer'];
 holdScreenLink('calendarapp://diary');
 const tree=await mount();
 expect(mockNav.navigate).not.toHaveBeenCalled();
 expect(mockNav.dispatch).not.toHaveBeenCalled();
 expect(takeScreenLink()).toBeNull();
 await renderer.act(async()=>tree.unmount());
});

test('yesterday\'s diary further down: a new one is pushed on top, the old one keeps its date (Sophie review)',async()=>{
 const today=new Date(Date.now()-(new Date().getHours()<4?86400000:0));
 const key=`${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
 mockNav.getRootState.mockImplementation(()=>({index:2,routes:[{name:'Main'},{name:'DiaryEdit',params:{date:'2000-01-01'}},{name:'PhotoViewer'}]}));
 holdScreenLink('calendarapp://diary');
 const tree=await mount();
 expect(mockNav.dispatch.mock.calls).toEqual([[{type:'PUSH',payload:{name:'DiaryEdit',params:{date:key}}}]]);
 expect(mockNav.navigate).not.toHaveBeenCalled();
 await renderer.act(async()=>tree.unmount());
 mockNav.getRootState.mockImplementation(()=>({index:mockNav.routes.length-1,routes:mockNav.routes.map(name=>({name}))}));
});
