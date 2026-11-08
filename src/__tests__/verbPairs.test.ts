import { n3Deck } from '../lib/n3Deck';
import { VERB_PAIRS, pairLabel, phraseParts, verbPairOf } from '../lib/verbPairs';

jest.mock('../lib/supabase', () => ({ supabase: {} }));

/** BL-37 (Haruka's 15 pairs): the back of a verb card shows its pair, を/が marked, no new text audio. */
const notes = new Map(n3Deck.notes.map(n => [n.ID, n]));

test('15 pairs, every card is in the N3 deck and its word matches the deck', () => {
  expect(VERB_PAIRS).toHaveLength(15);
  for (const p of VERB_PAIRS) for (const side of [p.transitive, p.intransitive]) {
    for (const id of [side.id, ...(side.alsoIds ?? [])]) {
      expect(notes.has(id)).toBe(true);
      expect(notes.get(id)!.Word).toBe(side.word);
    }
  }
});

test('a transitive card shows its intransitive pair and the other way round', () => {
  expect(verbPairOf('n3_hk_p008_020')).toMatchObject({ pair: { id: 'n3_hk_p008_041', word: '割れる', reading: 'われる' }, mine: '皿を割る', theirs: '皿が割れる' });
  expect(verbPairOf('n3_hk_p008_041')).toMatchObject({ pair: { id: 'n3_hk_p008_020', word: '割る' }, mine: '皿が割れる', theirs: '皿を割る' });
});

test('both 割る cards link to 割れる', () => {
  expect(verbPairOf('n3_hk_p020_025')?.pair.id).toBe('n3_hk_p008_041');
});

test('look-alike words that are not pairs stay unlinked', () => {
  expect(verbPairOf('n3_hk_p032_012')).toBeNull(); // すすめる (勧める)
  expect(verbPairOf('n3_hk_p019_042')).toBeNull(); // 延ばす
  expect(verbPairOf('n3_hk_p014_025')).toBeNull(); // 預ける (not a pair)
  expect(verbPairOf('nope')).toBeNull();
});

test('a phrase is split so only を and が can be coloured', () => {
  expect(phraseParts('皿を割る', '割る')).toEqual([{ text: '皿' }, { text: 'を', particle: true }, { text: '割る' }]);
  expect(phraseParts('お金がたまる', 'たまる')).toEqual([{ text: 'お金' }, { text: 'が', particle: true }, { text: 'たまる' }]);
  // が inside a word is not the particle: はりがね, 曲がる.
  expect(phraseParts('はりがねが曲がる', '曲がる')).toEqual([{ text: 'はりがね' }, { text: 'が', particle: true }, { text: '曲がる' }]);
  for (const p of VERB_PAIRS) {
    expect(phraseParts(p.phrase.transitive, p.transitive.word).filter(x => x.particle).map(x => x.text)).toEqual(['を']);
    expect(phraseParts(p.phrase.intransitive, p.intransitive.word).filter(x => x.particle).map(x => x.text)).toEqual(['が']);
  }
});

test('a word written in hiragana shows no reading; a kanji word shows it (Haruka)', () => {
  expect(pairLabel({ id: 'x', word: 'たまる', reading: 'たまる' })).toBe('たまる');
  expect(pairLabel({ id: 'x', word: '割れる', reading: 'われる' })).toBe('割れる（われる）');
});
