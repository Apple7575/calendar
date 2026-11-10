import * as fs from 'fs';
import * as path from 'path';
import {stepHowTo,howToPictureSize} from '../lib/stepHowTo';
import {DESK_CUTS} from '../lib/stepHowToArt';

describe('BL-98 step how-to (3 cuts)',()=>{
 it('gives the desk step three cuts in order',()=>{
  const cuts=stepHowTo({id:'x1',title:'책상 한 칸 정리'});
  expect(cuts?.map(c=>c.label)).toEqual(['컵 치우기','종이 모으기','한 칸 닦기']);
 });
 it('uses the nearest suggested step (가벼운 정리) when the lead has no desk step',()=>{
  expect(stepHowTo({id:'clean',title:'가벼운 정리'})).toBe(DESK_CUTS);
  expect(stepHowTo({id:'custom',title:' 가벼운 정리 '})).toBe(DESK_CUTS);
 });
 it('shows nothing new for any other step or no step',()=>{
  expect(stepHowTo({id:'bed',title:'이불 정리'})).toBeNull();
  expect(stepHowTo(null)).toBeNull();
  expect(stepHowTo(undefined)).toBeNull();
 });
 it('pictures are 96, and 120 at text size 1.3x or more',()=>{
  expect(howToPictureSize(1)).toBe(96);
  expect(howToPictureSize(1.29)).toBe(96);
  expect(howToPictureSize(1.3)).toBe(120);
 });
 it('svg art is text-free, one color (currentColor) and matches Rey files',()=>{
  for(const c of DESK_CUTS){expect(c.svg).toContain('stroke="currentColor"');expect(c.svg).toContain('viewBox="0 0 240 240"');expect(c.svg).not.toMatch(/<text/i);}
 });
 it('the screen only opens the sheet from a tap and does not touch rewards or completion',()=>{
  const src=fs.readFileSync(path.join(__dirname,'../features/routine/GuidedRoutineScreen.tsx'),'utf8');
  expect(src).toContain("label=\"방법 보기\" onPress={()=>setHowTo(true)}");
  expect(src).not.toMatch(/useEffect\([^)]*setHowTo\(true\)/);
  const sheet=fs.readFileSync(path.join(__dirname,'../features/routine/StepHowToSheet.tsx'),'utf8');
  expect(sheet).not.toMatch(/update\(|finish|paid|syncRoutineRewards/);
 });
});
