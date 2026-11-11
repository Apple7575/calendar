import {addDeck, emptyData, emptyDay, type RoutineData} from '../lib/routineModel';
import {addMyWord, startMyWordsStudy} from '../lib/myWords';
import {MY_DECK_ID} from '../lib/myWordsId';

// Entirely synthetic. Never read a device record, account, or backup file.
export const AUDIT_NOW = new Date(2026, 10, 10, 12);
export const AUDIT_DAY = '2026-11-10';
export const AUDIT_OWNER = '00000000-0000-4000-8000-000000000059';
export const jsonCopy = <T>(value:T):T => JSON.parse(JSON.stringify(value));
export function build59Record():RoutineData {
  let data = addDeck(emptyData(), '가짜 기본 덱', [{front:'一',back:'하나'},{front:'二',back:'둘'}], 'audit', AUDIT_NOW);
  data = addMyWord(data, '猫', '고양이', AUDIT_NOW);
  data = startMyWordsStudy(data, AUDIT_DAY, AUDIT_NOW);
  data.words = data.words.map((word, index) => index === 0 ? {...word, memo:{text:'가짜 기억',image:'p03',updatedAt:AUDIT_NOW.toISOString()}} : word);
  data.days[AUDIT_DAY] = {...data.days[AUDIT_DAY], plan:{ids:[data.words[0].id],reviewIds:[],newLimit:10,deferredIds:[data.words[1].id]}};
  data.days['2026-11-08'] = {...emptyDay(), morning:[true,true,true],paid:{morning:10,words:0,gym:0}};
  data.days[AUDIT_DAY] = {...data.days[AUDIT_DAY], morning:[true,true,true],paid:{morning:10,words:0,gym:0}};
  // No active ordinary words: the rescue calculation then needs only morning and focus.
  data.decks = data.decks.map(deck => ({...deck,active:deck.id === MY_DECK_ID}));
  data.bookSessions = [{id:'audit-focus',subject:'가짜 공부',startedAt:new Date(2026,10,10,9).toISOString(),completedAt:new Date(2026,10,10,10).toISOString(),seconds:3000,note:'가짜 기록',next:''}];
  return data;
}
