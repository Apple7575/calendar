import {characterForAction,animalRoles,sceneFriend} from '../features/routine/animalCast';
import {animalCharacters,animalClip} from '../features/routine/animalAssets';
import type {AnimalActionId,AnimalCharacterId} from '../features/routine/animalAssets';
test('activities keep a current companion; scene friends keep C01-C04 as role tokens for the scene resolver',()=>{
 for(const companion of animalCharacters.map(c=>c.id))for(const action of Object.keys(animalCharacters[0].actions) as AnimalActionId[]){
  const expected=Number(companion.slice(1))<5?'C05':companion;
  expect(characterForAction(action,companion)).toBe(expected);
  expect(sceneFriend(companion,action)).toBe(companion);
 }
 expect(Object.keys(animalRoles)).toHaveLength(17);
});

test('Diana clip table: the motions she named, one play each, resting on the first frame',()=>{
 const table:Record<string,string>={A02:'wave',A03:'head_tilt',A06:'jump',A07:'roll_onto_back',A08:'look_back',A09:'walk',A10:'wave',A60:'wave',A21:'sit',A22:'clap',A23:'cheer',A24:'hug',A27:'dance',A28:'twirl',A46:'pounce',A50:'blow_a_kiss'};
 for(const [action,slug] of Object.entries(table))expect(animalClip('C05',action as AnimalActionId).slug).toBe(slug);
 for(const clip of Object.values(animalCharacters.find(c=>c.id==='C05')!.actions)){expect(clip.loop).toBe(false);expect(clip.poster_frame).toBe(0);}
 expect(animalClip('C05','A01').hold_first_frame).toBe(true);expect(animalClip('C05','A02').hold_first_frame).toBeUndefined();
});
