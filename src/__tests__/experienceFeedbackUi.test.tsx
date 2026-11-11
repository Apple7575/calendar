import React from 'react';
import {ExperienceFeedbackProvider,useExperienceFeedback,useExperienceBlock} from '../features/routine/ExperienceFeedbackProvider';
import {publishPenaltyFeedback,type ExperienceEvent,type PenaltyReceipt} from '../lib/experienceFeedback';
import {ExperienceModal} from '../features/routine/ExperienceModal';
const renderer=require('react-test-renderer');
let mockBackground:(state:string)=>void=()=>{};
jest.mock('react-native',()=>({Platform:{OS:'ios'},Modal:'native-modal',AppState:{currentState:'active',addEventListener:(_name:string,fn:any)=>{mockBackground=fn;return {remove:jest.fn()}}}}));
jest.mock('../features/routine/RoutineProvider',()=>({useRoutine:()=>({accountId:'a'})}));
jest.mock('@react-navigation/native',()=>({NavigationContainerRefContext:require('react').createContext(null)}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({}),ThemeOverride:({children}:any)=>children}));
jest.mock('../features/routine/ui',()=>({PageScroll:require('react').createContext(null)}));
jest.mock('../features/routine/ExperienceOverlay',()=>({ExperienceOverlay:(props:any)=>require('react').createElement(require('../features/routine/ExperienceNativeModal').ExperienceNativeModal,{kind:'feedback',visible:props.visible,onDismiss:props.onDismiss},require('react').createElement('overlay',props))}));
let api:ReturnType<typeof useExperienceFeedback>;
function Probe({blocked=false}:{blocked?:boolean}){api=useExperienceFeedback();useExperienceBlock(blocked,'legacy');return null}
const event=(key='start'):ExperienceEvent=>({key,kind:'focus-start',title:'시작',result:'계획',detail:'집중해요',next:{label:'계속',onPress:jest.fn()}});
const receipt:PenaltyReceipt={key:'focus:t',source:'focus',reason:'중단',minutes:2,won:0,at:'2026-11-11T01:00:00Z',day:'2026-11-11',nativeConfirmed:false};
let trees:any[]=[];
const open=async(blocked=false)=>{let tree:any;await renderer.act(async()=>{tree=renderer.create(<ExperienceFeedbackProvider owner="a"><Probe blocked={blocked}/></ExperienceFeedbackProvider>)});trees.push(tree);return tree};
const flush=()=>renderer.act(async()=>{await new Promise(r=>setTimeout(r,5))});
const overlays=(tree:any)=>tree.root.findAllByType('overlay');
const nativeLegacy=(tree:any)=>tree.root.findAllByType('native-modal').find((n:any)=>n.props.testID==='legacy');
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
afterEach(async()=>{await renderer.act(async()=>trees.splice(0).forEach(t=>t.unmount()))});
test('rapid next and close do not run the next action twice or modify the receipt',async()=>{
 const tree=await open(),e=event();await renderer.act(async()=>{api.show(e)});expect(overlays(tree)).toHaveLength(1);
 const next=overlays(tree)[0].props.onNext;await renderer.act(async()=>{next();next()});expect(e.next!.onPress).not.toHaveBeenCalled();expect(overlays(tree)[0].props.visible).toBe(false);
 await renderer.act(async()=>tree.root.findAllByType('native-modal').find((n:any)=>n.props.testID!=='legacy').props.onDismiss());expect(e.next!.onPress).toHaveBeenCalledTimes(1);expect(overlays(tree)).toHaveLength(0);
 await renderer.act(async()=>{publishPenaltyFeedback('a',[receipt,receipt])});await flush();expect(overlays(tree)).toHaveLength(1);
 const snapshot=JSON.stringify(receipt);await renderer.act(async()=>overlays(tree)[0].props.onClose());expect(JSON.stringify(receipt)).toBe(snapshot);await renderer.act(async()=>tree.root.findAllByType('native-modal').find((n:any)=>n.props.testID!=='legacy').props.onDismiss());expect(overlays(tree)).toHaveLength(0);
});
test('old celebration blocker delays a receipt; background discards it without replay',async()=>{
 const tree=await open(true);await renderer.act(async()=>{publishPenaltyFeedback('a',[receipt]);expect(api.show(event())).toBe(false)});await flush();expect(overlays(tree)).toHaveLength(0);
 await renderer.act(async()=>{tree.update(<ExperienceFeedbackProvider owner="a"><Probe/></ExperienceFeedbackProvider>)});await flush();expect(overlays(tree)).toHaveLength(1);
 await renderer.act(async()=>{mockBackground('background')});expect(overlays(tree)[0].props.visible).toBe(false);await renderer.act(async()=>tree.root.findAllByType('native-modal').find((n:any)=>n.props.testID!=='legacy').props.onDismiss());expect(overlays(tree)).toHaveLength(0);await renderer.act(async()=>{mockBackground('active')});await flush();expect(overlays(tree)).toHaveLength(0);
});
test('other accounts and re-mounting do not replay receipts',async()=>{
 const tree=await open();await renderer.act(async()=>{publishPenaltyFeedback('other',[receipt])});await flush();expect(overlays(tree)).toHaveLength(0);
 await renderer.act(async()=>{publishPenaltyFeedback('a',[receipt])});await flush();await renderer.act(async()=>tree.unmount());
 const reopened=await open();await flush();expect(overlays(reopened)).toHaveLength(0);
});
test('an existing native modal owns the screen; a newly requested one waits for active feedback',async()=>{
 let tree:any;const render=(visible:boolean)=><ExperienceFeedbackProvider owner="a"><Probe/><ExperienceModal testID="legacy" visible={visible}/></ExperienceFeedbackProvider>;
 await renderer.act(async()=>{tree=renderer.create(render(true))});trees.push(tree);expect(api.show(event())).toBe(false);
 await renderer.act(async()=>tree.update(render(false)));expect(api.show(event())).toBe(false);await renderer.act(async()=>nativeLegacy(tree).props.onDismiss());await renderer.act(async()=>{api.show(event())});expect(overlays(tree)).toHaveLength(1);
 await renderer.act(async()=>tree.update(render(true)));expect(nativeLegacy(tree).props.visible).toBe(false);expect(overlays(tree)).toHaveLength(1);
 await renderer.act(async()=>api.dismiss());expect(nativeLegacy(tree).props.visible).toBe(false);await renderer.act(async()=>tree.root.findAllByType('native-modal').find((n:any)=>n.props.testID!=='legacy').props.onDismiss());expect(nativeLegacy(tree).props.visible).toBe(true);expect(overlays(tree)).toHaveLength(0);
});
test('an iOS modal retains ownership until its actual dismissal callback, preserving caller callbacks',async()=>{
 const shown=jest.fn(),dismissed=jest.fn();let tree:any;
 const render=(visible:boolean)=><ExperienceFeedbackProvider owner="a"><Probe/><ExperienceModal testID="legacy" visible={visible} onShow={shown} onDismiss={dismissed}/></ExperienceFeedbackProvider>;
 await renderer.act(async()=>{tree=renderer.create(render(true))});trees.push(tree);
 await renderer.act(async()=>nativeLegacy(tree).props.onShow({nativeEvent:{}}));
 await renderer.act(async()=>{publishPenaltyFeedback('a',[receipt]);tree.update(render(false))});await flush();expect(overlays(tree)).toHaveLength(0);
 await renderer.act(async()=>nativeLegacy(tree).props.onDismiss());await flush();expect(overlays(tree)).toHaveLength(1);expect(shown).toHaveBeenCalledTimes(1);expect(dismissed).toHaveBeenCalledTimes(1);
});
