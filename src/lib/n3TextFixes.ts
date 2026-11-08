import s220 from '../../assets/decks/n3-text-fixes/s2-20.json';
import s223 from '../../assets/decks/n3-text-fixes/s2-23.json';
import bl37 from '../../assets/decks/n3-text-fixes/bl-37.json';
import type { JapaneseNote } from './japaneseDeck';

/**
 * Reviewed text fixes for N3 cards, applied field by field (S2-20 Haruka's check;
 * S2-23 Korean translations follow the Japanese politeness, decision #7 A).
 * - A fix changes one field of one note, and only while that field still has the exact old text.
 *   So it works on any copy of the deck (bundled or received from the cloud, any revision), a second
 *   run changes nothing, and a cloud copy that brings the old text back is fixed again on the next run.
 * - Readings and recordings are never touched: only the fields below can be fixed.
 * - Lists run in order, so a later list may start from an earlier list's new text.
 */
export const TEXT_FIX_FIELDS = ['Word', 'Word_Meaning', 'Hint', 'Sentence', 'Sentence_Meaning', 'Grammar_Note'] as const;
export type TextFixField = typeof TEXT_FIX_FIELDS[number];
export type TextFix = { id: string; field: TextFixField; from: string; to: string };
export type TextFixList = { card: string; fixes: TextFix[] };

// BL-37 (Haruka): meanings and translations of the verb-pair cards, after S2-20 and S2-23.
export const N3_TEXT_FIX_LISTS: TextFixList[] = [s220 as TextFixList, s223 as TextFixList, bl37 as TextFixList];

const byNote = new Map<string, TextFix[]>();
for (const list of N3_TEXT_FIX_LISTS) for (const fix of list.fixes) {
  if (!(TEXT_FIX_FIELDS as readonly string[]).includes(fix.field)) throw new Error(`N3 글 수정은 ${fix.field} 칸을 바꿀 수 없어요.`);
  byNote.set(fix.id, [...(byNote.get(fix.id) ?? []), fix]);
}

/** The note with every fix whose old text it still has. Returns the same object when nothing changes. */
export function fixNoteText<T extends JapaneseNote>(note: T, keep?: Partial<JapaneseNote>): T {
  let next = note;
  for (const fix of byNote.get(note.ID) ?? []) {
    if (keep && fix.field in keep) continue; // the user's own edit wins
    if (next[fix.field] === fix.from) next = { ...next, [fix.field]: fix.to };
  }
  return next;
}
