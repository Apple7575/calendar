import { STUDY_ISSUES, type RoutineData, type StudyIssue, type Word } from './routineModel';
import type { TextFixField } from './n3TextFixes';

/**
 * "확인 필요" 카드가 고쳐지면 알려 주기 (BL-30, 3차 회의 Vera 제안, 결정 #20).
 * 검수한 글 고침(n3-text-fixes)이 확인 필요 카드에 들어가면, 무엇이 바뀌었는지 카드에 남기고 글 관련 신고는 닫는다.
 * 음성 신고는 글 고침으로 고쳐지지 않으므로 그대로 둔다. 아무도 표시하지 않은 카드는 지금처럼 조용히 고친다.
 */
export type FixedChange = { field: TextFixField; from: string; to: string };
export type WordFixed = { at: string; changes: FixedChange[]; issue: { categories: StudyIssue[]; note: string; updatedAt: string }; seenAt?: string };
const AUDIO: StudyIssue[] = ['audio', 'wordAudio', 'sentenceAudio'];
/** 신고 분류마다 그 분류를 고쳤다고 볼 칸. 'other'는 어느 글 칸이 바뀌어도 닫는다(Grace 리뷰 a). */
const FIELDS_OF: Partial<Record<StudyIssue, TextFixField[]>> = { meaning: ['Word', 'Word_Meaning', 'Hint'], example: ['Sentence', 'Sentence_Meaning', 'Grammar_Note'] };

/** 글이 바뀐 카드에 붙인다. 확인 필요가 아니거나 글 관련 신고가 없으면 그대로 둔다. */
export function noteFixed(before: Word, after: Word, now: Date): Word {
  const issue = before.issue;
  if (!issue || !before.fields || !after.fields) return after;
  const changes = (Object.keys(after.fields) as TextFixField[]).filter(k => (after.fields as Record<string, unknown>)[k] !== (before.fields as Record<string, unknown>)[k])
    .map(field => ({ field, from: String((before.fields as Record<string, unknown>)[field] ?? ''), to: String((after.fields as Record<string, unknown>)[field] ?? '') }));
  if (!changes.length) return after;
  const changed = new Set(changes.map(c => c.field));
  const closes = (c: StudyIssue) => !AUDIO.includes(c) && (c === 'other' ? true : (FIELDS_OF[c] ?? []).some(f => changed.has(f)));
  const closed = issue.categories.filter(closes), left = issue.categories.filter(c => !closes(c));
  // 분류 없이 메모만 쓴 신고는 'other'처럼 본다.
  const noteOnly = !issue.categories.length && !!issue.note;
  if (!closed.length && !noteOnly) return after;
  const fixed: WordFixed = { at: now.toISOString(), changes, issue: { ...issue, categories: closed } };
  return { ...after, fixed, issue: left.length ? { ...issue, categories: left } : undefined };
}

/** 카드에 보여 줄 알림. 모양이 틀리면 없는 것으로 읽는다(기록 불러오기를 막지 않는다). */
export function fixedNotice(word: Word): { at: string; changes: FixedChange[]; unseen: boolean; report: string } | null {
  const f = word.fixed as WordFixed | undefined;
  if (!f || typeof f.at !== 'string' || !Number.isFinite(Date.parse(f.at)) || !Array.isArray(f.changes) || f.changes.some(c => !c || typeof c.field !== 'string' || typeof c.from !== 'string' || typeof c.to !== 'string')) return null;
  const cats = Array.isArray(f.issue?.categories) ? f.issue.categories.map(c => STUDY_ISSUES[c] ?? String(c)).join(' · ') : '';
  const note = typeof f.issue?.note === 'string' ? f.issue.note.trim() : '';
  return { at: f.at, changes: f.changes, unseen: !f.seenAt, report: [cats, note].filter(Boolean).join(' — ') };
}

export function markFixedSeen(data: RoutineData, id: string, now = new Date()): RoutineData {
  const w = data.words.find(x => x.id === id);
  if (!w || !fixedNotice(w) || w.fixed!.seenAt) return data;
  return { ...data, words: data.words.map(x => x.id === id ? { ...x, fixed: { ...x.fixed!, seenAt: now.toISOString() } } : x) };
}

/** 모아둔 단어의 "고쳐진 카드" 목록. 최근 것부터. */
export function fixedWords(data: RoutineData): Word[] {
  return data.words.filter(w => fixedNotice(w)).sort((a, b) => b.fixed!.at.localeCompare(a.fixed!.at));
}
