import {animalCharacters,animalClip,loadAnimalClip} from '../features/routine/animalAssets';
import type {AnimalActionId} from '../features/routine/animalAssets';
import approved from '../../assets/animals/runtime/approved-black-cat-six.json';
import {idleAction} from '../lib/idleMotion';

test('only the six CEO-authorized original hashes have additive loader slots',()=>{
 const fs=require('fs'),path=require('path'),crypto=require('crypto');
 expect(approved.rows.map(row=>row.action)).toEqual(['run','running_leap','land','tiptoe','rub_eye','prepare_to_pounce']);
 expect(approved.build61_animals_excluded).toBe(true);expect(approved.develop_merge_authorized).toBe(false);
 for(const row of approved.rows){
  const slot=row.slot as AnimalActionId,clip=animalClip('C05',slot),source=loadAnimalClip('C05',slot);
  const bytes=fs.readFileSync(path.resolve(__dirname,'../../assets/animals/runtime',row.runtime));
  expect(crypto.createHash('sha256').update(bytes).digest('hex')).toBe(row.sha256);
  expect(clip.approved_source_sha256).toBe(row.sha256);expect(clip.slug).toBe(row.action);expect(clip.loop).toBe(false);
  expect(source).toEqual(JSON.parse(bytes));expect(source.op-source.ip).toBe(60);
 }
});

test('the six are distinct sources and do not alter existing idle cadence or other species fallbacks',()=>{
 const cat=animalCharacters.find(row=>row.id==='C05')!;
 const slugs=new Set(Object.values(cat.actions).filter(clip=>!clip.hold_first_frame&&clip.slug!=='read_book').map(clip=>clip.slug));
 expect(slugs.size).toBe(29);expect(slugs.has('chase_tail')).toBe(false);
 expect(Array.from({length:6},(_,n)=>idleAction('C05',n))).toEqual(['A02','A05','A39','A13','A08','A21']);
 expect(animalClip('C06','A61').slug).toBe('idle');
});
