import {activityAnimalId,displayAnimalCharacters,displayAnimalId,animalPeekLayout} from '../features/routine/animalPresentation';
import {animalCharacters} from '../features/routine/animalAssets';
import fit from '../../assets/animals/runtime/display-fit.json';

test('display cast has 13 current friends while archived runtime IDs remain available',()=>{
 expect(displayAnimalCharacters.map(c=>c.id)).toEqual(Array.from({length:13},(_,n)=>'C'+String(n+5).padStart(2,'0')));
 expect(animalCharacters).toHaveLength(17);
 for(const id of ['C01','C02','C03','C04'] as const){expect(displayAnimalId(id)).toBe('C05');expect(activityAnimalId(id,'C17')).toBe('C17');}
});

test('measured source hashes still match and idle height/baseline normalize without motion clipping',()=>{
 const fs=require('fs'),path=require('path'),crypto=require('crypto');
 for(const item of Object.values(fit.characters)){
  for(const source of item.sources){const bytes=fs.readFileSync(path.resolve(__dirname,'../../assets/animals/runtime',source.file));expect(crypto.createHash('sha256').update(bytes).digest('hex')).toBe(source.sha256);}
  expect(item.idleBounds.height*item.scale).toBeCloseTo(fit.referenceTarget.height,8);
  expect(256+item.moveDown*512+item.scale*(item.idleBounds.bottom-256)).toBeCloseTo(fit.referenceTarget.bottom,8);
  for(const coordinate of Object.values(item.renderedUnionBounds)){expect(coordinate).toBeGreaterThan(0);expect(coordinate).toBeLessThan(512);}
 }
 expect(fit.characters.C09.measuredFrames).toBe(181);expect(fit.characters.C15.measuredFrames).toBe(181);
});

test('peek crop and short fixed-height layouts contain measured ears and tails',()=>{
 for(const character of displayAnimalCharacters)for(const topCrop of [.2,.3,.31,.33])for(const height of [undefined,100]){
  const layout=animalPeekLayout(character.id,380,topCrop,height),bounds=fit.characters[character.id as keyof typeof fit.characters].renderedUnionBounds;
  expect(layout.size*(bounds.top/512-layout.topCrop)).toBeGreaterThan(0);
  expect(layout.size*(bounds.bottom/512-layout.topCrop)).toBeLessThan(layout.height);
 }
});
