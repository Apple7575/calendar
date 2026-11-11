import React from 'react';
import {AppState} from 'react-native';
import {animalCharacters,animalClip} from '../features/routine/animalAssets';
import {IDLE_MOTION,idleAction,idleMotionOff,idleSpeed} from '../lib/idleMotion';

const mockState={focused:true,reduced:false,timer:null as null|{phase:string;awaitingChoice?:boolean},animation:null as any};
jest.mock('@react-navigation/native',()=>({useIsFocused:()=>mockState.focused}));
jest.mock('../features/routine/motion',()=>({useReducedMotion:()=>mockState.reduced}));
jest.mock('../features/routine/RoutineProvider',()=>({useOptionalRoutine:()=>({data:{bookTimer:mockState.timer}})}));
jest.mock('../lib/animalPreference',()=>({useAnimalCharacter:()=>'C05'}));
jest.mock('../lib/haptics',()=>({tapLight:jest.fn()}));
jest.mock('../features/routine/BoriAnimation',()=>({BoriAnimation:(props:any)=>{mockState.animation=props;return null}}));
const {BoriMascot}=require('../features/routine/AnimalMascot');
const {MascotAutoMoves,MascotVisible}=require('../features/routine/mascotVisibility');
const renderer=require('react-test-renderer');

test('shared native layers also stop inside a hidden study section',()=>{
 const {AnimalSharedLayer}=require('../features/routine/AnimalSharedScene');
 const node=(visible:boolean)=>React.createElement(MascotVisible.Provider,{value:visible},React.createElement(AnimalSharedLayer,{id:'morning_back',animated:true}));
 let tree:any;
 renderer.act(()=>{tree=renderer.create(node(true))});expect(mockState.animation.active).toBe(true);
 renderer.act(()=>tree.update(node(false)));expect(mockState.animation.active).toBe(false);
 renderer.act(()=>tree.update(node(true)));expect(mockState.animation.active).toBe(true);
 renderer.act(()=>tree.unmount());
});

const P=IDLE_MOTION.periodMs;
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;(AppState as any).currentState='active'});
beforeEach(()=>{Object.assign(mockState,{focused:true,reduced:false,timer:null,animation:null});jest.useFakeTimers({doNotFake:['nextTick','setImmediate']});jest.setSystemTime(new Date(2026,10,10,9))});
afterEach(()=>jest.useRealTimers());

const show=(props:object,{tabs=true,visible=true}={})=>{let tree:any;renderer.act(()=>{tree=renderer.create(React.createElement(MascotAutoMoves.Provider,{value:tabs},React.createElement(MascotVisible.Provider,{value:visible},React.createElement(BoriMascot,props))))});return tree};
const pass=(ms:number)=>renderer.act(()=>{jest.advanceTimersByTime(ms)});
const finish=()=>renderer.act(()=>mockState.animation.onFinish());
const at=(tree:any)=>tree.root.findAll((n:any)=>typeof n.props.testID==='string'&&n.props.testID.startsWith('animal-')&&typeof n.props.onPress==='function')[0];
const showing=(tree:any)=>at(tree).props.testID;

test('every 2.5 seconds from one start to the next, in the rotation, resting on the first frame between',()=>{
 const tree=show({action:'A01'});
 expect(mockState.animation.stillFrame).toBe(0);
 pass(P-1);expect(showing(tree)).toBe('animal-C05-A01');
 pass(1);expect(showing(tree)).toBe('animal-C05-A02');expect(mockState.animation.active).toBe(true);expect(mockState.animation.loop).toBe(false);
 pass(2000);finish();
 expect(showing(tree)).toBe('animal-C05-A01');expect(mockState.animation.stillFrame).toBe(0);
 pass(499);expect(showing(tree)).toBe('animal-C05-A01');
 pass(1);expect(showing(tree)).toBe('animal-C05-A05');
});
test('the black cat rotation is wave, yawn, lick paw, scratch ear, look back, sit',()=>{
 expect([0,1,2,3,4,5,6].map(n=>animalClip('C05',idleAction('C05',n)).slug)).toEqual(['wave','yawn','lick_paw','scratch_ear','look_back','sit','wave']);
});
test('every friend fits inside the period and is not sped up much',()=>{
 for(const c of animalCharacters)for(let n=0;n<6;n++){
  const seconds=animalClip(c.id,idleAction(c.id,n)).duration_seconds,speed=idleSpeed(seconds);
  expect(seconds*1000/speed).toBeLessThanOrEqual(IDLE_MOTION.fitMs+.001);expect(IDLE_MOTION.fitMs).toBeLessThan(P);expect(speed).toBeLessThanOrEqual(1.35);
 }
});
test('a longer clip gets its speed for the idle turn only',()=>{
 const tree=show({action:'A01',character:'C01'});
 expect(mockState.animation.speed??1).toBe(1);
 pass(P);
 expect(showing(tree)).toBe('animal-C01-A02');
 expect(mockState.animation.speed).toBeCloseTo(idleSpeed(animalClip('C01','A02').duration_seconds));
});
test('a tap moves at once and the count starts over from there',()=>{
 const tree=show({action:'A01'});
 pass(1000);
 renderer.act(()=>at(tree).props.onPress());
 expect(showing(tree)).toBe('animal-C05-A06');
 pass(2000);finish();
 pass(P-2000-1);expect(showing(tree)).toBe('animal-C05-A01');
 pass(1);expect(showing(tree)).toBe('animal-C05-A02');
});
test('a tap during an idle turn replaces it',()=>{
 const tree=show({action:'A01'});
 pass(P);
 renderer.act(()=>at(tree).props.onPress());
 expect(showing(tree)).toBe('animal-C05-A06');
});
test('it does not cut into a celebration, and starts after it',()=>{
 const tree=show({action:'A27'});
 pass(P*3);
 expect(showing(tree)).toBe('animal-C05-A27');
 finish();
 expect(showing(tree)).toBe('animal-C05-A01');
 pass(0);expect(showing(tree)).toBe('animal-C05-A02');
});
test('a looping activity keeps going',()=>{
 const tree=show({action:'A17',character:'C02'});
 pass(P*3);
 expect(showing(tree)).toBe('animal-C02-A17');
});
test('a stuck turn goes back to rest even without a finish signal',()=>{
 const tree=show({action:'A01'});
 pass(P);expect(showing(tree)).toBe('animal-C05-A02');
 pass(IDLE_MOTION.stuckMs);
 expect(showing(tree)).not.toBe('animal-C05-A02');
});
test.each([
 ['outside the tabs',{tabs:false,visible:true},()=>{}],
 ['in a hidden section',{tabs:true,visible:false},()=>{}],
 ['on a screen behind another',{tabs:true,visible:true},()=>{mockState.focused=false}],
 ['with reduced motion',{tabs:true,visible:true},()=>{mockState.reduced=true}],
 ['while the focus timer runs',{tabs:true,visible:true},()=>{mockState.timer={phase:'focus'}}],
 ['while a focus break runs',{tabs:true,visible:true},()=>{mockState.timer={phase:'break'}}],
] as const)('nothing moves by itself %s',(_name,where,setup)=>{
 setup();
 const tree=show({action:'A01'},where);
 pass(P*3);
 expect(showing(tree)).toBe('animal-C05-A01');
});
test('nothing moves in the app background, and a friend can opt out',()=>{
 (AppState as any).currentState='background';
 const away=show({action:'A01'});
 (AppState as any).currentState='active';
 pass(P*3);expect(showing(away)).toBe('animal-C05-A01');
 const picker=show({action:'A01',autoMove:false});
 pass(P*3);expect(showing(picker)).toBe('animal-C05-A01');
});
test('the timer rule',()=>{
 expect(idleMotionOff(null)).toBe(false);expect(idleMotionOff({phase:'idle'})).toBe(false);expect(idleMotionOff({phase:'focus'})).toBe(true);expect(idleMotionOff({phase:'idle',awaitingChoice:true})).toBe(true);
});
