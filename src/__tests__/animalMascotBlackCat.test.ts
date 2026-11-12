import React from 'react';
const mockAnimation:{props:any}={props:null};
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>true}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>false}));
jest.mock('../features/routine/RoutineProvider',()=>({useOptionalRoutine:()=>null}));
jest.mock('../lib/animalPreference',()=>({useAnimalCharacter:()=>'C05',useFriendCast:()=>({main:'C05',scenes:{}})}));
jest.mock('../lib/haptics',()=>({tapLight:jest.fn()}));
jest.mock('../features/routine/BoriAnimation',()=>({BoriAnimation:(props:any)=>{mockAnimation.props=props;return null}}));
const {BoriMascot}=require('../features/routine/AnimalMascot');
const renderer=require('react-test-renderer');
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;require('react-native').AppState.currentState='active'});
const show=(props:object)=>{let tree:any;renderer.act(()=>{tree=renderer.create(React.createElement(BoriMascot,props))});return tree};
const friend=(tree:any,id:string)=>tree.root.findAll((n:any)=>n.props.testID===id&&typeof n.props.onPress==='function')[0];

test('at rest the black cat holds its first frame, and a tap still gets a reaction',()=>{
 const tree=show({action:'A01'});
 expect(mockAnimation.props.stillFrame).toBe(0);expect(mockAnimation.props.active).toBe(false);
 const rest=friend(tree,'animal-C05-A01');
 expect(rest.props.disabled).toBe(false);
 renderer.act(()=>rest.props.onPress());
 expect(friend(tree,'animal-C05-A06')).toBeTruthy();
 expect(mockAnimation.props.stillFrame).toBeUndefined();expect(mockAnimation.props.active).toBe(true);
});
test('a motion plays once and comes back to the held first frame',()=>{
 const tree=show({action:'A02'});
 expect(mockAnimation.props.loop).toBe(false);expect(mockAnimation.props.active).toBe(true);
 renderer.act(()=>mockAnimation.props.onFinish());
 expect(friend(tree,'animal-C05-A01')).toBeTruthy();
 expect(mockAnimation.props.stillFrame).toBe(0);
});
test('the black cat is drawn smaller; a friend drawn at normal size is not',()=>{
 const inner=(tree:any)=>tree.root.findAll((n:any)=>n.type==='View'&&n.props.pointerEvents==='none')[0].props.style;
 const [move,,scale]=inner(show({action:'A02',size:100})).transform;
 expect(move.translateY).toBeCloseTo(8.8);expect(scale).toEqual({scale:.75});
 expect(inner(show({action:'A02',size:100,character:'C01'})).transform).toEqual(inner(show({action:'A02',size:100,character:'C05'})).transform);
});
