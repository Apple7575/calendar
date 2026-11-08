import raw from '../../assets/decks/n3-verb-pairs.json';

/**
 * 자동사·타동사 짝 카드 (BL-37, 내용 Haruka 2026-11-08, Paul 결정).
 * N3 덱에 둘 다 있는 15쌍만 잇는다. 카드 뒷면에 "짝: 割れる（われる）· 皿を割る ↔ 皿が割れる" 한 줄을 보여 준다.
 * 1행 문구는 글자만(새 음성 없음). 짝 단어를 누르면 그 카드에 이미 있는 Word_Audio를 튼다.
 * 덱 파일·진도·음성은 바꾸지 않는다. 비슷해 보여도 짝이 아닌 말(勧める·延ばす·預ける)은 잇지 않는다.
 */
export type VerbSide = { id: string; word: string; reading: string; alsoIds?: string[] };
export type VerbPair = { transitive: VerbSide; intransitive: VerbSide; phrase: { transitive: string; intransitive: string } };
export const VERB_PAIRS: VerbPair[] = (raw as { pairs: VerbPair[] }).pairs;

const byNote = new Map<string, { pair: VerbSide; mine: string; theirs: string; mineVerb: string }>();
for (const p of VERB_PAIRS) {
  for (const id of [p.transitive.id, ...(p.transitive.alsoIds ?? [])]) byNote.set(id, { pair: p.intransitive, mine: p.phrase.transitive, theirs: p.phrase.intransitive, mineVerb: p.transitive.word });
  byNote.set(p.intransitive.id, { pair: p.transitive, mine: p.phrase.intransitive, theirs: p.phrase.transitive, mineVerb: p.intransitive.word });
}

/** 이 카드(노트 ID)의 짝. 짝이 없으면 null. */
export function verbPairOf(noteId: string | undefined): { pair: VerbSide; mine: string; theirs: string; mineVerb: string } | null {
  return (noteId && byNote.get(noteId)) || null;
}

/** 문구를 나눠 を·が만 색을 바꿀 수 있게 한다. 조사는 동사 바로 앞 글자다(はりがね·曲がる 안의 が는 조사가 아니다). */
export function phraseParts(phrase: string, verb: string): { text: string; particle?: true }[] {
  const chars = [...phrase], v = [...verb].length, i = chars.length - v - 1;
  if (!phrase.endsWith(verb) || i < 0 || (chars[i] !== 'を' && chars[i] !== 'が')) return [{ text: phrase }];
  const parts: { text: string; particle?: true }[] = [{ text: chars.slice(0, i).join('') }, { text: chars[i], particle: true }, { text: chars.slice(i + 1).join('') }];
  return parts.filter(p => p.text);
}

/** 짝 단어 이름. 단어가 읽기와 같으면(히라가나로 쓴 말) 읽기를 붙이지 않는다(Haruka). */
export const pairLabel = (side: VerbSide) => side.word === side.reading ? side.word : `${side.word}（${side.reading}）`;
