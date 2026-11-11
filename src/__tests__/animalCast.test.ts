import {characterForAction,animalRoles,sceneFriend} from '../features/routine/animalCast';
import {animalCharacters,animalClip} from '../features/routine/animalAssets';
import type {AnimalActionId,AnimalCharacterId} from '../features/routine/animalAssets';
test('activity roles remain stable when the chosen home companion changes',()=>{
 for(const companion of ['C01','C02','C03','C04','C05'] as AnimalCharacterId[]){
  expect(characterForAction('A11',companion)).toBe('C01');
  expect(characterForAction('A26',companion)).toBe('C02');
  expect(characterForAction('A36',companion)).toBe('C03');
  expect(characterForAction('A29',companion)).toBe('C03');
  expect(characterForAction('A30',companion)).toBe('C05');
  expect(characterForAction('A51',companion)).toBe('C04');
  expect(characterForAction('A02',companion)).toBe(companion);
 }
});
test('every character has a distinct role and an appropriate portrait action',()=>{
 expect(Object.keys(animalRoles)).toHaveLength(animalCharacters.length);
 expect(new Set(['C01','C02','C03','C04','C05'].map(id=>animalRoles[id as AnimalCharacterId].label)).size).toBe(5);
 expect(animalRoles.C01.pose).toBe('A04');expect(animalRoles.C02.pose).toBe('A17');expect(animalRoles.C03.pose).toBe('A36');expect(animalRoles.C04.pose).toBe('A45');
});
test('the black cat plays the 17 mapped motions itself and hands prop scenes to the otter',()=>{
 for(const action of ['A01','A02','A03','A06','A07','A08','A09','A10','A21','A22','A23','A24','A27','A28','A46','A50','A60'] as AnimalActionId[])expect(characterForAction(action,'C05')).toBe('C05');
 for(const action of ['A41','A42','A43','A47','A48','A49','A54','A55','A56','A57','A59'] as AnimalActionId[]){expect(characterForAction(action,'C05')).toBe('C03');expect(characterForAction(action,'C04')).toBe('C04');}
});
test('Diana clip table: the motions she named, one play each, resting on the first frame',()=>{
 const table:Record<string,string>={A02:'wave',A03:'head_tilt',A06:'jump',A07:'roll_onto_back',A08:'look_back',A09:'walk',A10:'wave',A60:'wave',A21:'sit',A22:'clap',A23:'cheer',A24:'hug',A27:'dance',A28:'twirl',A46:'pounce',A50:'blow_a_kiss'};
 for(const [action,slug] of Object.entries(table))expect(animalClip('C05',action as AnimalActionId).slug).toBe(slug);
 for(const clip of Object.values(animalCharacters.find(c=>c.id==='C05')!.actions)){expect(clip.loop).toBe(false);expect(clip.poster_frame).toBe(0);}
 expect(animalClip('C05','A01').hold_first_frame).toBe(true);expect(animalClip('C05','A02').hold_first_frame).toBeUndefined();
});
test('decision #80: yellow cat scenes use the black cat when it has the motion, and other friends are untouched',()=>{
 for(const action of ['A05','A23','A27','A30','A45'] as AnimalActionId[])expect(sceneFriend('C04',action)).toBe('C05');
 for(const action of ['A12','A20','A39','A40','A44','A51','A52','A53'] as AnimalActionId[])expect(sceneFriend('C04',action)).toBe('C04');
 expect(sceneFriend('C01','A27')).toBe('C01');expect(sceneFriend('C03','A30')).toBe('C03');
 expect(characterForAction('A45','C01')).toBe('C05');expect(characterForAction('A51','C01')).toBe('C04');
 expect(animalClip('C05','A45').slug).toBe('lie_down');
});
