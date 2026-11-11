import {animalCharacters,animalClip,loadAnimalClip} from '../features/routine/animalAssets';
import {characterForAction} from '../features/routine/animalCast';
import {idleAction} from '../lib/idleMotion';
import type {AnimalActionId,AnimalCharacterId} from '../features/routine/animalAssets';

const additions=['C06','C07','C08','C09','C10','C11','C12','C13','C14','C15','C16','C17'] as AnimalCharacterId[];

test('adds the requested 12 companions without reassigning the five existing identities',()=>{
 expect(animalCharacters.map(c=>c.id)).toEqual(['C01','C02','C03','C04','C05',...additions]);
 expect(animalCharacters.slice(0,5).map(c=>c.name)).toEqual(['북극곰','고슴도치','수달','고양이','검은 고양이']);
 expect(animalCharacters.slice(5).map(c=>c.name)).toEqual(['강아지','여우','부엉이','알파카','페럿','거북이','사슴','늑대','사자','코알라','라쿤','코끼리']);
});

test('every new companion resolves every existing scene to its own valid vector source',()=>{
 for(const id of additions){
  for(const action of Object.keys(animalCharacters[0].actions) as AnimalActionId[]){
   const metadata=animalClip(id,action),source=loadAnimalClip(id,action);
   expect(metadata.json.startsWith(id+'/')).toBe(true);
   expect(source.w).toBe(512);expect(source.h).toBe(512);expect(source.fr).toBe(30);
   expect(source.op).toBeGreaterThan(source.ip);
   expect(source.assets??[]).toEqual([]);
   expect(source.layers.some((layer:{ty:number})=>layer.ty===2)).toBe(false);
  }
 }
});

test('unapproved turns are absent and missing motion falls back to the same companion idle',()=>{
 for(const id of additions){
  const character=animalCharacters.find(c=>c.id===id)!;
  expect(Object.values(character.actions).some(clip=>clip.slug==='look_back')).toBe(false);
  expect(animalClip(id,'A08').json).toBe(animalClip(id,'A01').json);
  expect(loadAnimalClip(id,'A08')).toBe(loadAnimalClip(id,'A01'));
  for(let turn=0;turn<6;turn++)expect(character.actions[idleAction(id,turn)]).toBeDefined();
 }
});

test('approved alpaca and koala greetings play while missing tap reactions safely use an available action',()=>{
 for(const id of ['C09','C15'] as AnimalCharacterId[]){
  expect(animalClip(id,'A02').slug).toBe('wave');
  expect(animalClip(id,'A23').slug).toBe('cheer');
  expect(animalClip(id,'A45').slug).toBe('lie_down');
  expect(animalClip(id,'A02').hold_first_frame).not.toBe(true);
  expect(characterForAction('A02',id)).toBe(id);
 }
});
