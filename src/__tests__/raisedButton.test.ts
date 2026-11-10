import React from 'react';
import {nudgeDepth,pressReleaseDelay,raisedDepth,raisedFaceColor,sheenColors,SHEEN_LOCATIONS} from '../lib/raisedButton';
import {colorRoles,mixColor} from '../theme/roles';
import {getTheme,nightTheme} from '../theme/themes';

const THEMES=[getTheme('routine'),getTheme('dark'),nightTheme];

const {act,create}=require('react-test-renderer');
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@expo/vector-icons',()=>({Ionicons:'Ionicons'}));
jest.mock('../lib/haptics',()=>({tapLight:jest.fn()}));
jest.mock('../lib/trail',()=>({noteTap:jest.fn(),tapName:()=>'x'}));
jest.mock('../lib/strangeHub',()=>({openStrange:jest.fn()}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({}),useRoute:()=>({}),useIsFocused:()=>true}));
jest.mock('../features/routine/BoriMascot',()=>({BoriMascot:'Mascot'}));
jest.mock('../theme/ThemeContext',()=>{const {getTheme:g}=jest.requireActual('../theme/themes');return {useTheme:()=>g('routine')}});
const {Action}=require('../features/routine/ui') as typeof import('../features/routine/ui');

function render(props:Partial<React.ComponentProps<typeof Action>>){
 let tree:{root:any};
 act(()=>{tree=create(React.createElement(Action,{label:'다음',onPress:()=>{},...props}))});
 return tree!.root;
}
const flat=(s:unknown):Record<string,unknown>=>Array.isArray(s)?Object.assign({},...s.map(flat)):((s??{}) as Record<string,unknown>);

describe('raised Action',()=>{
 test('large button keeps height 56 with a 50 face over depth 6',()=>{
  const r=render({});
  expect(flat(r.findByProps({testID:'action-edge'}).props.style).top).toBe(6);
  expect(flat(r.findByProps({testID:'action-face'}).props.style).minHeight).toBe(50);
  expect(flat(r.findByProps({testID:'action-face'}).props.style).marginBottom).toBe(6);
 });
 test('compact button keeps height 48 with a 43 face over depth 5',()=>{
  const r=render({compact:true});
  expect(flat(r.findByProps({testID:'action-edge'}).props.style).top).toBe(5);
  expect(flat(r.findByProps({testID:'action-face'}).props.style).minHeight).toBe(43);
 });
 test('only the secondary face shows a border',()=>{
  const face=flat(render({}).findByProps({testID:'action-face'}).props.style);
  expect(face.borderColor).toBe(face.backgroundColor);
  expect(face.borderWidth).toBe(1);
  const quiet=flat(render({secondary:true}).findByProps({testID:'action-face'}).props.style);
  expect(quiet.borderColor).toBe(getTheme('routine').colors.border);
 });
 test.each([[{disabled:true}],[{loading:true}]])('a button that cannot be pressed has no depth %j',props=>{
  const r=render(props);
  expect(r.findAllByProps({testID:'action-edge'})).toHaveLength(0);
  expect(flat(r.findByProps({testID:'action-face'}).props.style).minHeight).toBe(56);
 });
});
test('the Today button passes its nudge through to Action',()=>{
 const {PriorityButton}=require('../features/routine/PriorityUI');
 let tree:{root:any};
 act(()=>{tree=create(React.createElement(PriorityButton,{label:'시작',onPress:()=>{},nudge:true}))});
 expect(tree!.root.findAll((n:{props:{depth?:number}})=>n.props.depth===6).length).toBeGreaterThan(0);
});
describe('raised button rules',()=>{
 test('depth is 6 large, 5 compact, 0 when it cannot be pressed',()=>{
  expect(raisedDepth(false,false)).toBe(6);expect(raisedDepth(true,false)).toBe(5);expect(raisedDepth(false,true)).toBe(0);expect(raisedDepth(true,true)).toBe(0);
 });
 test('a very short tap stays down for 70ms',()=>{
  expect(pressReleaseDelay(10)).toBe(60);expect(pressReleaseDelay(70)).toBe(0);expect(pressReleaseDelay(400)).toBe(0);
 });
 test('reduced motion shows the press as the edge colour, otherwise the face keeps its fill',()=>{
  expect(raisedFaceColor('#111111','#222222',true,true,6)).toBe('#222222');
  expect(raisedFaceColor('#111111','#222222',true,false,6)).toBe('#111111');
  expect(raisedFaceColor('#111111','#222222',false,true,6)).toBe('#111111');
  expect(raisedFaceColor('#111111','#222222',true,true,0)).toBe('#111111');
 });
 test('the light has five stops, and its ends are the side colour at alpha 0 in all three themes',()=>{
  expect(THEMES.map(t=>sheenColors(t)[2])).toEqual(['rgba(255,255,255,.72)','rgba(255,255,255,1)','rgba(255,255,255,.95)']);
  expect(THEMES.map(t=>sheenColors(t)[1])).toEqual(['rgba(255,255,255,.16)','rgba(72,112,24,.34)','rgba(58,78,24,.34)']);
  for(const t of THEMES){const c=sheenColors(t);expect(c).toHaveLength(5);expect(c[0]).toBe(c[1].replace(/,\.\d+\)$/,',0)'));expect(c[4]).toBe(c[0]);expect(c[3]).toBe(c[1]);}
  expect(SHEEN_LOCATIONS).toEqual([0,.22,.5,.78,1]);
 });
 test('the button presses itself less deep than a finger does',()=>{
  expect(nudgeDepth(6)).toBe(4);expect(nudgeDepth(5)).toBe(3);
 });
 test('secondary depth is visibly different from the card border in every theme',()=>{
  for(const t of THEMES){
   expect(colorRoles(t).secondary.edge).toBe(mixColor(t.colors.border,t.isDark?'#FFFFFF':'#000000',t.isDark?.08:.12));
   expect(colorRoles(t).secondary.edge).not.toBe(t.colors.border);
  }
 });
});
