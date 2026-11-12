import React from 'react';
import {Modal,Switch,Text} from 'react-native';
import {FocusClock} from '../features/routine/PomodoroClock';
import {warmRender,WARM_TIMEOUT} from './warmRender';

jest.mock('@expo/vector-icons',()=>({Ionicons:()=>null}));
jest.mock('../features/routine/ui',()=>({Icon:()=>null}));
jest.mock('../lib/haptics',()=>({tapLight:()=>{}}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})}));
const renderer=require('react-test-renderer');
const PENALTY='벌점 10분·1,000원';
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeAll(()=>warmRender(()=>React.createElement(FocusClock,{design:'A',left:200,running:true,phase:'focus',subject:'회로',onClose:()=>{},onPause:()=>{},onFinish:()=>{}})),WARM_TIMEOUT);

async function clock(props:object){
 const fns={onFinish:jest.fn(),onPause:jest.fn(),onRotate:jest.fn(),onLeaveNote:jest.fn(),onBreak:jest.fn(),onDeclare:jest.fn(),alarm:jest.fn()};
 let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(FocusClock,{design:'A',left:200,running:true,phase:'focus',subject:'전기 실기',onClose:()=>{},onPause:fns.onPause,onFinish:fns.onFinish,onRotate:fns.onRotate,onLeaveNote:fns.onLeaveNote,onBreak:fns.onBreak,onDeclare:fns.onDeclare,quitPenalty:PENALTY,askQuit:()=>null,alarm:{on:true,onChange:fns.alarm},...props}))});
 const label=(t:any)=>[t.props.children].flat().join('');
 const texts=()=>tree.root.findAllByType(Text).map(label);
 const press=async(name:string)=>{let n=tree.root.findAllByType(Text).find((t:any)=>label(t)===name);if(!n)throw new Error('no '+name+' in '+texts().join(' | '));while(!n.props.onPress)n=n.parent;await renderer.act(async()=>n.props.onPress())};
 const openMenu=async()=>{const b=tree.root.findAll((n:any)=>n.props.testID==='focus-menu-button'&&typeof n.props.onPress==='function')[0];await renderer.act(async()=>b.props.onPress())};
 return {tree,fns,texts,press,openMenu,done:()=>renderer.act(async()=>tree.unmount())};
}

test('outside the menu only the study actions stay: no finish, subject, memo or old icons',async()=>{
 const c=await clock({});
 const t=c.texts().join('|');
 expect(t).toContain('사진 찍고 마치기');expect(t).toMatch(/휴식/);
 expect(t).not.toMatch(/과목 보기|멈추고 메모|시간 조정/);
 expect(c.tree.root.findAll((n:any)=>n.props.accessibilityLabel==='집중 시계 닫기').length).toBeGreaterThan(0);
 await c.done();
});

test.each([{phase:'focus',left:0},{phase:'focus',left:-90},{phase:'break',left:180}])('photo-ready $phase/$left retains the photo callback separately from rest and no-photo quit',async({phase,left})=>{
 const c=await clock({left:0,ready:true,onDeclare:undefined,dueMinutes:25});
 const onPhoto=jest.fn();
 await renderer.act(async()=>c.tree.update(React.createElement(FocusClock,{design:'A',left,running:true,phase,subject:'전기 실기',ready:true,onPause:c.fns.onPause,onClose:()=>{},onPhoto,onBreak:c.fns.onBreak,onFinish:c.fns.onFinish})));
 await c.press('사진 찍고 마치기');
 expect(onPhoto).toHaveBeenCalledTimes(1);
 expect(c.fns.onBreak).not.toHaveBeenCalled();expect(c.fns.onFinish).not.toHaveBeenCalled();
 if(phase==='focus'){await c.press('휴식 5분');expect(c.fns.onBreak).toHaveBeenCalledTimes(1);}
 expect(onPhoto).toHaveBeenCalledTimes(1);await c.done();
});

test('photo finish stays unavailable when neither the photo gate nor early-declare gate is open',async()=>{
 const c=await clock({ready:false,onDeclare:undefined,onPhoto:jest.fn()});
 expect(c.texts()).not.toContain('사진 찍고 마치기');await c.done();
});

test('early photo finish retains the declare callback rather than the penalty or break callbacks',async()=>{
 const c=await clock({});await c.press('사진 찍고 마치기');
 expect(c.fns.onDeclare).toHaveBeenCalledTimes(1);
 expect(c.fns.onFinish).not.toHaveBeenCalled();expect(c.fns.onBreak).not.toHaveBeenCalled();await c.done();
});
test('the menu holds sound, alarm, rotate, subject and memo; finishing is folded until asked',async()=>{
 const c=await clock({});
 await c.openMenu();
 const t=c.texts().join('|');
 for(const want of ['집중 소리','휴식 알람','세로로 돌리기','과목','전기 실기','멈추고 메모','공부를 끝내야 하나요?'])expect(t).toContain(want);
 expect(t).not.toContain('그래도 공부 마치기');
 await c.press('공부를 끝내야 하나요?');
 expect(c.texts()).toContain('그래도 공부 마치기');
 await c.done();
});
test('finishing from the menu goes through the same penalty step, and nothing ends on the first press',async()=>{
 const c=await clock({});
 await c.openMenu();await c.press('공부를 끝내야 하나요?');await c.press('그래도 공부 마치기');
 expect(c.fns.onFinish).not.toHaveBeenCalled();
 expect(c.texts()).toContain('한 번 더 누르면 마쳐요\n'+PENALTY);
 await c.press('한 번 더 누르면 마쳐요\n'+PENALTY);
 expect(c.fns.onFinish).toHaveBeenCalledTimes(1);
 await c.done();
});
test('menu rows act: alarm switch, rotate and memo close the menu and call through',async()=>{
 const c=await clock({});
 await c.openMenu();
 const alarm=c.tree.root.findAll((n:any)=>n.type===Switch&&n.props.accessibilityLabel==='휴식 끝 알람')[0];
 await renderer.act(async()=>alarm.props.onValueChange(false));
 expect(c.fns.alarm).toHaveBeenCalledWith(false);
 await c.press('세로로 돌리기');expect(c.fns.onRotate).toHaveBeenCalledTimes(1);
 await c.openMenu();await c.press('멈추고 메모');expect(c.fns.onLeaveNote).toHaveBeenCalledTimes(1);
 await c.done();
});
test('every modal opens in landscape too (the timer opens landscape by default)',async()=>{
 const c=await clock({});
 await c.openMenu();
 const modals=c.tree.root.findAllByType(Modal);
 expect(modals.length).toBeGreaterThan(0);
 for(const m of modals)expect(m.props.supportedOrientations).toEqual(expect.arrayContaining(['portrait','landscape']));
 const src=require('fs').readFileSync(require('path').join(__dirname,'../features/routine/FocusNoise.tsx'),'utf8');
 expect(src).toMatch(/supportedOrientations=\{\['portrait', 'landscape'\]\}/);
 await c.done();
});
test('the top bar is drawn after the button panel, so a tall panel cannot cover its touches',async()=>{
 const c=await clock({});
 const order=c.tree.root.findAll((n:any)=>typeof n.type==='string'&&(n.props.testID==='action-panel'||n.props.testID==='focus-top-controls')).map((n:any)=>n.props.testID);
 expect(order.indexOf('action-panel')).toBeLessThan(order.lastIndexOf('focus-top-controls'));
 await c.done();
});
test('in overtime (inverted) the menu works the same',async()=>{
 const c=await clock({left:-30,overtimeFlashDone:true});
 await c.openMenu();
 expect(c.texts()).toContain('공부를 끝내야 하나요?');
 await c.done();
});
test('#34: the wait after a rest says the cumulative mark too, not the stage length',async()=>{
 const c=await clock({phase:'idle',running:false,restOvertime:30,requiredMinutes:3,untilMinutes:5});
 const t=c.texts().join('|');
 expect(t).toContain('5분까지 집중 시작');expect(t).not.toContain('3분까지');
 await c.done();
});
jest.mock('../features/routine/NudgeToast',()=>({useNudgeToast:()=>{}}));
