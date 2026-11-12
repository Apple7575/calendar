// #WJH6G (11/12): inside the home bookmark card the main button and the progress ring take the chosen bookmark's colour.
import {getTheme} from '../theme/themes';
import {colorRoles} from '../theme/roles';
import {contrastRatio,homeBookmarkAccent,homeBookmarkTheme,homeBookmarkTone} from '../features/routine/homeBookmarkVisuals';
import type {HomeBookmarkTab} from '../lib/homeBookmarks';

const tabs:HomeBookmarkTab[]=['recommend','words','writing','radio','focus','speaking','content','commute','quiz','morning','evening','workout','plan'];
const themes=[getTheme('routine'),getTheme('dark')];

test('without a tab the card keeps the app primary (old callers unchanged)',()=>{
 for(const t of themes)expect(homeBookmarkTheme(t).colors.primary).toBe(t.colors.primary);
});
test.each(tabs)('%s: primary and soft come from the bookmark tone, not the app green',tab=>{
 for(const t of themes){
  const card=homeBookmarkTheme(t,tab),tone=homeBookmarkTone(tab,t.isDark);
  expect(card.colors.primary).not.toBe(t.colors.primary);
  expect(card.colors.primarySoft).toBe(tone.fill);
  expect(card.colors.primary).toBe(homeBookmarkAccent(tab,t).fill);
  // dark card background stays the bookmark card's own surface
  if(t.isDark)expect(card.colors.card).toBe('#2B2F33');
 }
});
test.each(tabs)('%s: filled-button text keeps at least 4.5:1 in light and dark',tab=>{
 for(const t of themes){
  const card=homeBookmarkTheme(t,tab),role=colorRoles(card);
  expect(contrastRatio(role.primary.fill,role.primary.on)).toBeGreaterThanOrEqual(4.5);
 }
});
test('recommend is purple-toned and words is blue-toned (visibly different from each other)',()=>{
 const light=getTheme('routine');
 expect(homeBookmarkAccent('recommend',light).fill).not.toBe(homeBookmarkAccent('words',light).fill);
 expect(homeBookmarkAccent('recommend',light).fill).toBe('#6C4FA2');
});
test('contrastRatio matches the WCAG reference values',()=>{
 expect(contrastRatio('#000000','#FFFFFF')).toBeCloseTo(21,1);
 expect(contrastRatio('#777777','#FFFFFF')).toBeCloseTo(4.48,1);
});
