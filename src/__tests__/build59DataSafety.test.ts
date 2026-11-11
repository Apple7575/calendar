import {earned, getDay, type RoutineData} from '../lib/routineModel';
import {makeBackup, openBackup, validateBackup} from '../lib/routineBackup';
import {openSavedData, setAsideCount, validateRoutineData} from '../lib/safeLoad';
import {deferredIdsOf} from '../lib/reviewBalance';
import {wordMemoImage, wordMemoText} from '../lib/lapseWords';
import {MY_DECK_ID} from '../lib/myWordsId';
import {routineStreak} from '../lib/routineActivity';
import {AUDIT_DAY as DAY, AUDIT_NOW as NOW, AUDIT_OWNER as OWNER, build59Record, jsonCopy} from './build59DataSafety.fixture';

jest.mock('../lib/supabase', () => ({supabase:{}}));
const roundTrip = (data:RoutineData) => openBackup(jsonCopy(makeBackup(data, OWNER)), OWNER, NOW).data;

test('build 59 synthetic record opens unchanged and survives three real backup codec round trips', () => {
  const data = build59Record(), saved = jsonCopy(data);
  expect(openSavedData(data, NOW)).toBe(data);
  let restored = data;
  for (let i=0; i<3; i++) restored = roundTrip(restored);
  expect(restored).toEqual(saved);
  expect(setAsideCount(restored)).toBe(0);
  expect(deferredIdsOf(getDay(restored, DAY))).toEqual([data.words[1].id]);
  expect(wordMemoImage(restored.words[0])).toBe('p03');
  expect(restored.decks.find(deck => deck.id === MY_DECK_ID)).toEqual(data.decks.find(deck => deck.id === MY_DECK_ID));
  expect(getDay(restored, DAY).additionalByDeck![MY_DECK_ID]).toEqual(getDay(data, DAY).additionalByDeck![MY_DECK_ID]);
  expect(data).toEqual(saved);
});

test.each([null, false, 7, 'broken', {}, [null, 3, 'kept', false]])('malformed deferredIds %j remains recoverable and its reader returns only strings', broken => {
  const data = build59Record();
  (data.days[DAY].plan as unknown as {deferredIds:unknown}).deferredIds = broken;
  const opened = roundTrip(openSavedData(jsonCopy(data), NOW));
  expect(deferredIdsOf(getDay(opened, DAY))).toEqual(Array.isArray(broken) ? ['kept'] : []);
  // Current loader preserves this optional field; it does not validate/quarantine it.
  expect(opened.days[DAY].plan!.deferredIds).toEqual(broken);
  expect(earned(getDay(opened, DAY))).toBe(earned(getDay(data, DAY)));
});

test.each([null, false, 3, {}, [], 'unknown-picture', 'https://invalid.example/picture'])('malformed or unknown memo.image %j never becomes an image reference', image => {
  const data = build59Record();
  (data.words[0].memo as unknown as {image:unknown}).image = image;
  const restored = roundTrip(openSavedData(jsonCopy(data), NOW));
  expect(wordMemoImage(restored.words[0])).toBe('');
  expect(wordMemoText(restored.words[0])).toBe('가짜 기억');
  expect(restored.words[0].memo!.image).toEqual(image);
});

test('a corrupt own-word card is preserved aside, without dropping the own deck or other cards', () => {
  const data = build59Record(), own = data.words.find(word => word.deckId === MY_DECK_ID)!;
  own.card.due = 'broken-date';
  const saved = jsonCopy(data), opened = openSavedData(data, NOW);
  expect(opened.setAside).toContainEqual({at:NOW.toISOString(),where:`words[${data.words.indexOf(own)}]`,value:own});
  expect(opened.words.map(word => word.id)).toEqual(data.words.filter(word => word !== own).map(word => word.id));
  expect(opened.decks).toEqual(saved.decks);
  expect(roundTrip(opened)).toEqual(jsonCopy(opened));
  expect(openSavedData(opened, NOW)).toBe(opened);
  expect(data).toEqual(saved);
});

test('a corrupt own-deck study batch alone is kept aside and survives backup', () => {
  const data = build59Record();
  (data.days[DAY].additionalByDeck![MY_DECK_ID] as unknown as {ids:unknown}).ids = null;
  const saved = jsonCopy(data.days[DAY].additionalByDeck), opened = openSavedData(data, NOW);
  expect(opened.setAside).toContainEqual({at:NOW.toISOString(),where:`days.${DAY}.additionalByDeck`,value:saved});
  expect(opened.words).toEqual(data.words);
  expect(opened.decks).toEqual(data.decks);
  expect(roundTrip(opened)).toEqual(jsonCopy(opened));
});

test('rescue is derived again after a backup; no streakRescue storage field is required', () => {
  const data = build59Record(), before = routineStreak(data, DAY);
  expect(before).toMatchObject({current:3,rescue:'done',bridgedDays:['2026-11-09']});
  expect(routineStreak(roundTrip(data), DAY)).toEqual(before);
  expect(makeBackup(data, OWNER).data).not.toHaveProperty('streakRescue');
  const broken = jsonCopy(data); broken.bookSessions![0].seconds = -1;
  const opened = roundTrip(openSavedData(broken, NOW));
  expect(opened.setAside!.some(row => row.where === 'bookSessions[0]')).toBe(true);
  expect(routineStreak(opened, DAY).rescue).not.toBe('done');
});

test('fields absent from this base are opaque forward data, not validated small-goal support', () => {
  const data = build59Record();
  const unknown = {smallGoals:{synthetic:'unsupported-shape'},streakRescue:{synthetic:'not-a-stored-feature'},radioProgress:{synthetic:'not-a-stored-feature'}};
  Object.assign(data, unknown);
  Object.assign(data.days[DAY], {bonus:{smallGoal:-999}});
  const restored = roundTrip(data);
  expect(restored).toMatchObject(unknown);
  expect((restored.days[DAY].bonus as unknown as {smallGoal:number}).smallGoal).toBe(-999);
  // This explicitly records the validation gap: unknown fields pass, and smallGoal earns nothing here.
  expect(earned(getDay(restored, DAY))).toBe(10);
  expect(() => validateRoutineData(restored)).not.toThrow();
});

test('broken backup input still checks ownership and version before opening anything', () => {
  const backup = jsonCopy(makeBackup(build59Record(), OWNER));
  backup.data.words[0].card.due = 'bad';
  expect(() => validateBackup(jsonCopy(backup), OWNER)).toThrow();
  expect(() => openBackup(jsonCopy(backup), 'another-owner', NOW)).toThrow('같은 계정');
  expect(() => openBackup({...backup,data:{...backup.data,version:2}}, OWNER, NOW)).toThrow();
  expect(() => validateRoutineData(openBackup(backup, OWNER, NOW).data)).not.toThrow();
});
