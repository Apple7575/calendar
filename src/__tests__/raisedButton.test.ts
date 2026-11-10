import React from 'react';
import {claimActionShine,pressReleaseDelay,raisedDepth,raisedFaceColor,resetActionShine,shineAlpha} from '../lib/raisedButton';
import {colorRoles,mixColor} from '../theme/roles';
import {getTheme,nightTheme} from '../theme/themes';

const THEMES=[getTheme('routine'),getTheme('dark'),nightTheme];

const {act,create}=require('react-test-renderer');
const AsyncStorage=require('@react-native-async-storage/async-storage/jest/async-storage-mock');
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('@expo/vector-icons',()=>({Ionicons:'Ionicons'}));
jest.mock('../lib/haptics',()=>({tapLight:jest.fn()}));
jest.mock('../lib/trail',()=>({noteTap:jest.fn(),tapName:()=>'x'}));
jest.mock('../lib/strangeHub',()=>({openStrange:jest.fn()}));
jest.mock('@react-navigation/native',()=>({useNavigation:()=>({}),useRoute:()=>({})}));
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
test('the Today button passes its shine through to Action',()=>{
 const {PriorityButton}=require('../features/routine/PriorityUI');
 let tree:{root:any};
 act(()=>{tree=create(React.createElement(PriorityButton,{label:'시작',onPress:()=>{},shine:'todayNow'}))});
 expect(tree!.root.findAll((n:{props:{screen?:string}})=>n.props.screen==='todayNow').length).toBeGreaterThan(0);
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
 test('a screen shines once a day and again the next day, even after the app restarts',async()=>{
  await AsyncStorage.clear();resetActionShine();
  expect(await claimActionShine('study','2026-11-09')).toBe(true);
  expect(await claimActionShine('study','2026-11-09')).toBe(false);
  expect(await claimActionShine('home','2026-11-09')).toBe(true);
  resetActionShine();
  expect(await claimActionShine('study','2026-11-09')).toBe(false);
  expect(await claimActionShine('home','2026-11-09')).toBe(false);
  expect(await claimActionShine('study','2026-11-10')).toBe(true);
 });
 test('no shine when the record cannot be read',async()=>{
  await AsyncStorage.clear();resetActionShine();
  (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('read failed'));
  expect(await claimActionShine('study','2026-11-09')).toBe(false);
  expect(await claimActionShine('study','2026-11-09')).toBe(true);
 });
 test('a damaged record does not stop the shine for good',async()=>{
  await AsyncStorage.setItem('routine.actionShine.v1','{broken');resetActionShine();
  expect(await claimActionShine('study','2026-11-09')).toBe(true);
 });
 test('shine strength follows the three themes',()=>{
  expect(THEMES.map(t=>shineAlpha(t))).toEqual([.42,.72,.6]);
 });
 test('secondary depth is visibly different from the card border in every theme',()=>{
  for(const t of THEMES){
   expect(colorRoles(t).secondary.edge).toBe(mixColor(t.colors.border,t.isDark?'#FFFFFF':'#000000',t.isDark?.08:.12));
   expect(colorRoles(t).secondary.edge).not.toBe(t.colors.border);
  }
 });
});
