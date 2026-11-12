import React from 'react';
let mockMeasure:((fn:(x:number,y:number,w:number,h:number)=>void)=>void)|undefined;
jest.mock('react-native',()=>{
 const R=require('react');
 const Pressable=R.forwardRef((p:any,ref:any)=>{R.useImperativeHandle(ref,()=>({measureInWindow:mockMeasure}));return R.createElement('pressable',{...p,style:typeof p.style==='function'?p.style({pressed:false}):p.style},p.children)});
 return {View:'view',Text:'text',Platform:{OS:'ios'},Pressable,useWindowDimensions:()=>({width:390,height:844})};
});
jest.mock('@expo/vector-icons',()=>({Ionicons:'icon'}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{text:'#111',textMuted:'#777',card:'#fff',border:'#ddd'}})}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>true}));
jest.mock('../features/routine/ExperienceModal',()=>({ExperienceModal:(p:any)=>p.visible?require('react').createElement('modal',p,p.children):null}));
import {InfoTip,infoTipPlacement} from '../features/routine/InfoTip';
const renderer=require('react-test-renderer');let tree:any;
beforeEach(()=>{mockMeasure=undefined;(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
afterEach(async()=>{await renderer.act(async()=>tree?.unmount());tree=undefined});
const texts=()=>tree.root.findAllByType('text').map((t:any)=>t.props.children);
const button=()=>tree.root.findAll((n:any)=>n.type==='pressable'&&n.props.accessibilityLabel!=='도움말 닫기')[0];

test('icon button is labelled and the tip text stays hidden until tapped, then closes from backdrop and back gesture',async()=>{
 mockMeasure=fn=>fn(100,200,32,32);
 await renderer.act(async()=>{tree=renderer.create(<InfoTip text={['첫 줄','둘째 줄']} label="보상 규칙 도움말" hint="규칙을 보여줘요"/>)});
 expect(button().props.accessibilityRole).toBe('button');expect(button().props.accessibilityLabel).toBe('보상 규칙 도움말');expect(button().props.accessibilityHint).toBe('규칙을 보여줘요');
 expect(tree.root.findAllByType('modal')).toHaveLength(0);expect(texts()).toEqual([]);
 await renderer.act(async()=>button().props.onPress());
 expect(texts()).toEqual(['첫 줄','둘째 줄']);
 const bubble=tree.root.findAll((n:any)=>n.type==='view'&&n.props.accessibilityLiveRegion==='polite')[0];
 expect(bubble.props.style.top).toBe(200+32+4);
 await renderer.act(async()=>tree.root.findByProps({testID:'info-tip-backdrop'}).props.onPress());
 expect(tree.root.findAllByType('modal')).toHaveLength(0);
 await renderer.act(async()=>button().props.onPress());
 await renderer.act(async()=>tree.root.findByType('modal').props.onRequestClose());
 expect(tree.root.findAllByType('modal')).toHaveLength(0);
});

test('default label is 도움말 and a missing measure falls back to a centered bubble',async()=>{
 await renderer.act(async()=>{tree=renderer.create(<InfoTip text="한 줄"/>)});
 expect(button().props.accessibilityLabel).toBe('도움말');
 await renderer.act(async()=>button().props.onPress());
 expect(texts()).toEqual(['한 줄']);
 const style=tree.root.findAll((n:any)=>n.type==='view'&&n.props.accessibilityLiveRegion==='polite')[0].props.style;
 expect(style.left).toBe(45);expect(style.width).toBe(300);
});

test('placement flips above low anchors and clamps to 16px gutters',()=>{
 const screen={width:390,height:844};
 expect(infoTipPlacement({x:360,y:700,width:32,height:32},screen)).toEqual({width:300,left:74,bottom:844-700+4});
 expect(infoTipPlacement({x:0,y:100,width:32,height:32},screen)).toEqual({width:300,left:16,top:136});
});

test('inline mode (inside a sheet) toggles a text block under the label without opening a second modal',async()=>{
 await renderer.act(async()=>{tree=renderer.create(<InfoTip inline text={['첫 줄','둘째 줄']} label="시트 도움말">{React.createElement('text',null,'제목')}</InfoTip>)});
 const icon=()=>tree.root.findAll((n:any)=>n.type==='pressable'&&n.props.accessibilityLabel==='시트 도움말')[0];
 const block=()=>tree.root.findAll((n:any)=>n.type==='view'&&n.props.testID==='info-tip-inline');
 expect(texts()).toEqual(['제목']);expect(icon().props.accessibilityState).toEqual({expanded:false});expect(block()).toHaveLength(0);
 await renderer.act(async()=>icon().props.onPress());
 expect(tree.root.findAllByType('modal')).toHaveLength(0);
 expect(block()).toHaveLength(1);expect(block()[0].props.accessibilityLiveRegion).toBe('polite');
 expect(texts()).toEqual(['제목','첫 줄','둘째 줄']);expect(icon().props.accessibilityState).toEqual({expanded:true});
 await renderer.act(async()=>icon().props.onPress());
 expect(block()).toHaveLength(0);expect(texts()).toEqual(['제목']);
});
