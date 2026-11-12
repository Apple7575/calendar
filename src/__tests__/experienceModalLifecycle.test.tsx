import React from 'react';
import {ExperienceFeedbackProvider,useExperienceFeedback} from '../features/routine/ExperienceFeedbackProvider';
import {ExperienceModal} from '../features/routine/ExperienceModal';
import {publishPenaltyFeedback} from '../lib/experienceFeedback';
const renderer=require('react-test-renderer');
let mockAppState:(value:string)=>void=()=>{};
jest.mock('react-native',()=>({Platform:{OS:'ios'},Modal:'native-modal',View:'view',Text:'text',ScrollView:'scroll',useWindowDimensions:()=>({height:844,fontScale:1}),AccessibilityInfo:{announceForAccessibility:jest.fn()},AppState:{currentState:'active',addEventListener:(_name:string,fn:any)=>{mockAppState=fn;return {remove:jest.fn()}}}}));
jest.mock('react-native-svg',()=>({__esModule:true,default:'svg',Path:'path'}));
jest.mock('@react-navigation/native',()=>({NavigationContainerRefContext:require('react').createContext(null),NavigationContext:require('react').createContext(null),NavigationRouteContext:require('react').createContext(null)}));
jest.mock('../features/routine/RoutineProvider',()=>({RoutineContext:require('react').createContext(null),useRoutine:()=>({accountId:'a'})}));
jest.mock('../lib/animalPreference',()=>({useAnimalCharacter:()=>'C05',useFriendCast:()=>({main:'C05',scenes:{}})}));
jest.mock('../features/routine/AnimalMascot',()=>({BoriMascot:()=>null}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>false}));
jest.mock('../theme/ThemeContext',()=>{const R=require('react'),C=R.createContext({isDark:false,colors:{background:'#fff',text:'#000'}});return {useTheme:()=>R.useContext(C),ThemeOverride:({theme,children}:any)=>R.createElement(C.Provider,{value:theme},children)}});
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
jest.mock('../features/routine/ui',()=>({PageScroll:require('react').createContext(null),Action:(p:any)=>require('react').createElement('action',p),Link:(p:any)=>require('react').createElement('link',p),Copy:({children}:any)=>require('react').createElement('text',null,children)}));
let api:ReturnType<typeof useExperienceFeedback>,tree:any;
function Probe(){api=useExperienceFeedback();return null}
const scene=(key='start',next=jest.fn())=>({key,kind:'focus-start' as const,title:'집중 시작',result:'계획',detail:'첫 행동',next:{label:'다음',onPress:next}});
const receipt=(key:string)=>({key,source:'focus' as const,reason:key,minutes:10,won:0,at:'2026-11-11T00:00:00Z',day:'2026-11-11',nativeConfirmed:false});
const view=(legacy:boolean,owner='a',dismissed=()=>{})=><ExperienceFeedbackProvider owner={owner}><Probe/>{legacy?<ExperienceModal visible testID="legacy" onDismiss={dismissed} animationType="fade"/>:null}</ExperienceFeedbackProvider>;
const native=()=>tree.root.findAllByType('native-modal');
const legacy=()=>native().find((n:any)=>n.props.testID==='legacy');
const feedback=()=>native().find((n:any)=>n.props.testID!=='legacy');
const flush=()=>renderer.act(async()=>{await jest.advanceTimersByTimeAsync(1)});
beforeEach(()=>{jest.useFakeTimers();(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
afterEach(async()=>{await renderer.act(async()=>tree?.unmount());jest.useRealTimers()});
async function mount(show=false){await renderer.act(async()=>{tree=renderer.create(view(show))})}

test('conditional legacy unmount retains its native instance and occupancy until actual onDismiss',async()=>{
 const dismissed=jest.fn();await renderer.act(async()=>{tree=renderer.create(view(true,'a',dismissed))});
 await renderer.act(async()=>legacy().props.onShow({nativeEvent:{}}));
 await renderer.act(async()=>{publishPenaltyFeedback('a',[receipt('one')]);tree.update(view(false))});await flush();
 expect(legacy()).toBeDefined();expect(legacy().props.visible).toBe(false);expect(feedback()).toBeUndefined();expect(api.show(scene())).toBe(false);
 await renderer.act(async()=>{await jest.advanceTimersByTimeAsync(10000)});expect(feedback()).toBeUndefined();
 await renderer.act(async()=>legacy().props.onDismiss());await flush();expect(feedback()?.props.visible).toBe(true);expect(dismissed).toHaveBeenCalledTimes(1);
});
test('feedback close keeps waiting legacy hidden and next navigation deferred until actual onDismiss',async()=>{
 await mount();const next=jest.fn();await renderer.act(async()=>api.show(scene('start',next)));await renderer.act(async()=>feedback().props.onShow({nativeEvent:{}}));
 await renderer.act(async()=>tree.update(view(true)));expect(legacy().props.visible).toBe(false);
 const nextButton=tree.root.findByType('action').props.onPress;await renderer.act(async()=>{nextButton();nextButton()});
 expect(feedback()).toBeDefined();expect(feedback().props.visible).toBe(false);expect(legacy().props.visible).toBe(false);expect(next).not.toHaveBeenCalled();expect(api.active).toBe(true);
 await renderer.act(async()=>{await jest.advanceTimersByTimeAsync(10000)});expect(legacy().props.visible).toBe(false);expect(next).not.toHaveBeenCalled();
 const ack=feedback().props.onDismiss;expect(typeof ack).toBe('function');await renderer.act(async()=>ack());await flush();
 expect(legacy().props.visible).toBe(true);expect(next).toHaveBeenCalledTimes(1);await renderer.act(async()=>ack());expect(next).toHaveBeenCalledTimes(1);
});
test('queued receipts cannot replace a closing raw overlay without native acknowledgement',async()=>{
 await mount();await renderer.act(async()=>publishPenaltyFeedback('a',[receipt('one'),receipt('two')]));await flush();
 const first=feedback();await renderer.act(async()=>first.props.onShow({nativeEvent:{}}));await renderer.act(async()=>api.dismiss());await flush();
 expect(feedback()).toBe(first);expect(first.props.visible).toBe(false);expect(api.show(scene())).toBe(false);
 await renderer.act(async()=>first.props.onDismiss());await flush();expect(feedback().props.visible).toBe(true);expect(tree.root.findAllByType('text').some((n:any)=>typeof n.props.children==='string'&&n.props.children.startsWith('two'))).toBe(true);
});
test('account replacement preserves the closing native lease but drops the old next callback',async()=>{
 const {ExperienceNativeModalHost}=require('../features/routine/ExperienceNativeModal');
 const rootView=(owner:string)=><ExperienceNativeModalHost scope={owner}><ExperienceFeedbackProvider key={owner} owner={owner}><Probe/></ExperienceFeedbackProvider></ExperienceNativeModalHost>;
 await renderer.act(async()=>{tree=renderer.create(rootView('a'))});const next=jest.fn();await renderer.act(async()=>api.show(scene('old',next)));await renderer.act(async()=>feedback().props.onShow({nativeEvent:{}}));
 await renderer.act(async()=>tree.root.findByType('action').props.onPress());const oldAck=feedback().props.onDismiss;
 await renderer.act(async()=>tree.update(rootView('b')));expect(api.show(scene('new'))).toBe(false);expect(feedback().props.visible).toBe(false);
 await renderer.act(async()=>oldAck());await flush();expect(next).not.toHaveBeenCalled();let accepted=false;await renderer.act(async()=>{accepted=api.show(scene('new'))});expect(accepted).toBe(true);
});

test('lifting a legacy modal preserves its local theme, navigation, route and page-scroll contexts',async()=>{
 const {NavigationContainerRefContext,NavigationContext,NavigationRouteContext}=require('@react-navigation/native'),{ThemeOverride,useTheme}=require('../theme/ThemeContext'),{PageScroll}=require('../features/routine/ui'),{RoutineContext}=require('../features/routine/RoutineProvider');
 const nav={navigate:jest.fn()},route={key:'local'},scroll={scrollBy:jest.fn()},routine={accountId:'local-account'},navigationRef={isReady:()=>true};let seen:any;
 function Content(){seen={theme:useTheme(),nav:React.useContext(NavigationContext),route:React.useContext(NavigationRouteContext),scroll:React.useContext(PageScroll),routine:React.useContext(RoutineContext),navigationRef:React.useContext(NavigationContainerRefContext)};return null}
 await renderer.act(async()=>{tree=renderer.create(<ExperienceFeedbackProvider owner="a"><Probe/><RoutineContext.Provider value={routine}><NavigationContainerRefContext.Provider value={navigationRef}><NavigationContext.Provider value={nav}><NavigationRouteContext.Provider value={route}><ThemeOverride theme={{isDark:true,colors:{text:'local'}}}><PageScroll.Provider value={scroll}><ExperienceModal visible><Content/></ExperienceModal></PageScroll.Provider></ThemeOverride></NavigationRouteContext.Provider></NavigationContext.Provider></NavigationContainerRefContext.Provider></RoutineContext.Provider></ExperienceFeedbackProvider>)});
 expect(seen).toEqual({theme:{isDark:true,colors:{text:'local'}},nav,route,scroll,routine,navigationRef});
});

test('a never-presented feedback request cancels without a fabricated native dismissal or next callback',async()=>{
 await mount();const next=jest.fn();await renderer.act(async()=>{api.show(scene('raced',next));tree.update(view(true))});
 expect(legacy().props.visible).toBe(true);expect(feedback().props.visible).toBe(false);
 await renderer.act(async()=>mockAppState('background'));expect(feedback()).toBeUndefined();expect(next).not.toHaveBeenCalled();
 await renderer.act(async()=>mockAppState('active'));expect(api.show(scene('after'))).toBe(false);
 await renderer.act(async()=>tree.update(view(false)));expect(api.show(scene('after'))).toBe(false);await renderer.act(async()=>legacy().props.onDismiss());
 let accepted=false;await renderer.act(async()=>{accepted=api.show(scene('after'))});expect(accepted).toBe(true);expect(next).not.toHaveBeenCalled();
});
test('background closes without replay or deferred navigation, including a presenting modal with no onShow yet',async()=>{
 await mount(true);await renderer.act(async()=>tree.update(view(false)));expect(legacy()).toBeDefined();expect(api.show(scene())).toBe(false);
 await renderer.act(async()=>legacy().props.onDismiss());await flush();const next=jest.fn();await renderer.act(async()=>api.show(scene('shown',next)));
 await renderer.act(async()=>tree.root.findByType('action').props.onPress());const ack=feedback().props.onDismiss;
 await renderer.act(async()=>mockAppState('background'));await renderer.act(async()=>mockAppState('active'));await renderer.act(async()=>ack());await flush();
 expect(next).not.toHaveBeenCalled();expect(feedback()).toBeUndefined();
});
