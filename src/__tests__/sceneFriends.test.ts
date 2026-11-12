import {AUTO_SCENE_FRIENDS,MOTION_FRIEND,resolveFriend,resolveSceneFriend} from '../features/routine/animalCast';
import {hasAnimalAction} from '../features/routine/animalAssets';
import type {FriendCast} from '../lib/animalPreference';

const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({getItem:jest.fn(async(k:string)=>mockStore.get(k)??null),setItem:jest.fn(async(k:string,v:string)=>{mockStore.set(k,v)})}));
const MAIN='routine.animal.character.v1',SCENES='routine.animal.sceneFriends.v1';
type Prefs=typeof import('../lib/animalPreference');
const fresh=()=>{jest.resetModules();return require('../lib/animalPreference') as Prefs};
const castOf=(p:Prefs)=>{const React=require('react'),renderer=require('react-test-renderer');let value!:FriendCast;const Probe=()=>{value=p.useFriendCast();return null};renderer.act(()=>{renderer.create(React.createElement(Probe))});return value};
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>mockStore.clear());

const auto:FriendCast={main:'C05',scenes:{}};
const foxHome:FriendCast={main:'C07',scenes:{}};

test('#MWJNJ picking the fox for 홈 changes only the home friend',()=>{
 expect(resolveFriend({},'A01',foxHome)).toBe('C07');
 expect(resolveSceneFriend('home','A01',foxHome)).toBe('C07');
 // Role tokens used by the scenes: C01 아침, C02 학습, C03 집중, C04 저녁, plus explicit reward scenes.
 for(const [ref,action] of [[{character:'C01'},'A04'],[{character:'C04'},'A45'],[{character:'C02'},'A17'],[{character:'C03'},'A31'],[{scene:'reward'},'A25'],[{scene:'reward'},'A23']] as const){
  expect(resolveFriend(ref,action,foxHome)).not.toBe('C07');
  expect(resolveFriend(ref,action,foxHome)).toBe(resolveFriend(ref,action,auto));
 }
});

test('자동 keeps each scene friend and every scene pose: a friend without the motion hands it to the motion friend',()=>{
 expect(resolveSceneFriend('reward','A23',auto)).toBe(AUTO_SCENE_FRIENDS.reward);
 expect(resolveSceneFriend('reward','A23',auto)).toBe('C09');
 expect(resolveSceneFriend('study','A01',auto)).toBe('C08');
 expect(resolveSceneFriend('reward','A25',auto)).toBe(MOTION_FRIEND);
 expect(resolveSceneFriend('study','A17',auto)).toBe(MOTION_FRIEND);
 for(const scene of ['morning','evening','study','focus','reward'] as const)for(const action of ['A01','A02','A04','A12','A17','A23','A25','A31','A45'] as const)
  expect(hasAnimalAction(resolveSceneFriend(scene,action,auto),action)).toBe(true);
 // Explicit C05/C06+ friends and the home friend never turn into another scene's friend.
 expect(resolveFriend({character:'C17'},'A01',foxHome)).toBe('C17');
});

test('an assigned scene friend is shown for every motion of that scene; missing motions use its own idle',()=>{
 const cast:FriendCast={main:'C05',scenes:{evening:'C15',reward:'C07'}};
 expect(resolveFriend({character:'C04'},'A12',cast)).toBe('C15');
 expect(resolveFriend({character:'C04'},'A45',cast)).toBe('C15');
 expect(resolveFriend({scene:'reward'},'A25',cast)).toBe('C07');
 expect(resolveFriend({character:'C01'},'A04',cast)).toBe('C05');
 expect(resolveFriend({},'A01',cast)).toBe('C05');
 // A retired or unknown assignment falls back to the scene default.
 expect(resolveSceneFriend('reward','A25',{main:'C05',scenes:{reward:'C03'}})).toBe(MOTION_FRIEND);
});

test('per-scene friends save, restore after restart, and go back to 자동',async()=>{
 const p=fresh();
 await p.setSceneFriend('reward','C07');await p.setSceneFriend('evening','C15');
 expect(JSON.parse(mockStore.get(SCENES)!)).toEqual({reward:'C07',evening:'C15'});
 expect(mockStore.get(MAIN)).toBeUndefined();
 const next=fresh();await next.loadAnimalPreference();
 expect(castOf(next)).toEqual({main:'C05',scenes:{reward:'C07',evening:'C15'}});
 await next.setSceneFriend('reward',null);
 expect(JSON.parse(mockStore.get(SCENES)!)).toEqual({evening:'C15'});
 await next.setSceneFriend('home','C07');
 expect(mockStore.get(MAIN)).toBe('C07');expect(castOf(next)).toEqual({main:'C07',scenes:{evening:'C15'}});
 await expect(next.setSceneFriend('study','C02')).rejects.toThrow();
 expect(JSON.parse(mockStore.get(SCENES)!)).toEqual({evening:'C15'});
});

test('migration: an existing single fox choice becomes the home friend only',async()=>{
 mockStore.set(MAIN,'C07');
 const p=fresh();await p.loadAnimalPreference();
 const cast=castOf(p);
 expect(cast).toEqual({main:'C07',scenes:{}});
 expect(resolveFriend({},'A01',cast)).toBe('C07');
 expect(resolveFriend({character:'C04'},'A05',cast)).toBe('C05');
 expect(resolveFriend({scene:'reward'},'A23',cast)).toBe('C09');
 expect(mockStore.get(SCENES)).toBeUndefined();
});

test('broken or unknown stored scene friends are ignored, keeping 자동',async()=>{
 const p=fresh();
 expect(p.parseSceneFriends('not json')).toEqual({});
 expect(p.parseSceneFriends(JSON.stringify({reward:'C99',home:'C07',party:'C07',study:'C02',focus:'C11'}))).toEqual({focus:'C11'});
 mockStore.set(SCENES,'{');await p.loadAnimalPreference();
 expect(castOf(p)).toEqual({main:'C05',scenes:{}});
});
