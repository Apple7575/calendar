// BL-79: friends met on finish screens, kept by week. Display only: rewards, money, streaks and locks never read this.
import manifest from '../../assets/animals/runtime/manifest.json';
import { addDays } from './dateUtils';
import { WEEK_LABELS, weekDays } from './metricWeek';
import type { RoutineData } from './routineModel';

export const ALBUM_PLACES = { morning: '아침 루틴', evening: '저녁 루틴', words: '단어', gym: '운동', study: '공부 보상' } as const;
export type AlbumPlace = keyof typeof ALBUM_PLACES;
export type AlbumScene = { friend: string; action: string; place: AlbumPlace; days: string[] };
export type AlbumWeek = { scenes: AlbumScene[] };
export type AlbumSceneInput = { friend: string; action: string; place: AlbumPlace };
export type AlbumSceneView = AlbumScene & { name: string; first: boolean };

const KEEP_WEEKS = 8;
const DAY = /^\d{4}-\d{2}-\d{2}$/;
const clips = manifest as unknown as { id: string; actions: Record<string, { name: string } | undefined> }[];
const clipName = (friend: unknown, action: unknown) => {
  const actions = clips.find(c => c.id === friend)?.actions;
  // Own names only: 'constructor' in a broken backup must not pass as an action.
  return actions && typeof action === 'string' && Object.prototype.hasOwnProperty.call(actions, action) ? actions[action]?.name : undefined;
};
const sceneKey = (s: { friend: string; action: string }) => `${s.friend}:${s.action}`;

export const weekStart = (dayKey: string) => weekDays(dayKey)[0].key;

/** Reads one week and skips whatever is malformed, so a bad row never blocks the record or the rest of the week. */
function readScenes(raw: unknown): AlbumScene[] {
  const scenes = (raw as { scenes?: unknown } | null | undefined)?.scenes;
  if (!Array.isArray(scenes)) return [];
  return scenes.flatMap((s): AlbumScene[] => {
    if (!s || typeof s !== 'object') return [];
    const { friend, action, place, days } = s as Record<string, unknown>;
    if (!clipName(friend, action) || typeof place !== 'string' || !Object.prototype.hasOwnProperty.call(ALBUM_PLACES, place) || !Array.isArray(days)) return [];
    const valid = [...new Set(days.filter((d): d is string => typeof d === 'string' && DAY.test(d)))];
    return valid.length ? [{ friend: friend as string, action: action as string, place: place as AlbumPlace, days: valid }] : [];
  });
}

function readWeeks(data: RoutineData): Record<string, AlbumScene[]> {
  const raw: unknown = data.album;
  if (!raw || typeof raw !== 'object') return {};
  return Object.fromEntries(Object.entries(raw).filter(([week]) => DAY.test(week)).map(([week, value]) => [week, readScenes(value)]));
}

/** Same data back when this scene is already written for this day, so only a real change saves. */
export function recordAlbumScene(data: RoutineData, scene: AlbumSceneInput, dayKey: string): RoutineData {
  if (!clipName(scene.friend, scene.action)) return data;
  const week = weekStart(dayKey), weeks = readWeeks(data), scenes = weeks[week] ?? [], found = scenes.find(s => sceneKey(s) === sceneKey(scene));
  if (found?.days.includes(dayKey)) return data;
  weeks[week] = found
    ? scenes.map(s => s === found ? { ...s, days: [...s.days, dayKey] } : s)
    : [...scenes, { friend: scene.friend, action: scene.action, place: scene.place, days: [dayKey] }];
  const oldest = addDays(week, -7 * KEEP_WEEKS);
  return { ...data, album: Object.fromEntries(Object.entries(weeks).filter(([key, list]) => key >= oldest && list.length).map(([key, list]) => [key, { scenes: list }])) };
}

export function albumView(data: RoutineData, week: string): { week: string; scenes: AlbumSceneView[]; firstCount: number } {
  const weeks = readWeeks(data), keys = Object.keys(weeks).filter(k => weeks[k].length).sort();
  const earlier = new Set(keys.filter(k => k < week).flatMap(k => weeks[k].map(sceneKey)));
  // The first recorded week would mark everything as first, so it shows no badge.
  const badges = !!keys.length && week !== keys[0];
  const scenes = (weeks[week] ?? []).map(s => ({ ...s, name: clipName(s.friend, s.action)!, first: badges && !earlier.has(sceneKey(s)) }));
  return { week, scenes, firstCount: scenes.filter(s => s.first).length };
}

export const albumSceneCount = (s: AlbumScene) => `${s.days.length >= 7 ? '매일' : `${s.days.length}일`} · ${ALBUM_PLACES[s.place]}`;

export function albumSceneSentence(s: AlbumScene): { line: string; days: string } {
  const labels = weekDays(s.days[0]).flatMap((d, i) => s.days.includes(d.key) ? [WEEK_LABELS[i]] : []);
  return { line: `${ALBUM_PLACES[s.place]}에서 ${s.days.length}일 만났어요`, days: labels.join(' · ') };
}

export function albumNav(week: string, thisWeek: string): { prev: string | null; next: string | null } {
  return { prev: week > addDays(thisWeek, -7 * KEEP_WEEKS) ? addDays(week, -7) : null, next: week < thisWeek ? addDays(week, 7) : null };
}

type AlbumCounts = { scenes: unknown[]; firstCount: number };
const monthDay = (key: string) => ({ month: Number(key.slice(5, 7)), day: Number(key.slice(8, 10)) });

export function albumWeekLabel(week: string, thisWeek: string): string {
  const a = monthDay(week), b = monthDay(addDays(week, 6));
  return `${a.month}월 ${a.day}일 – ${a.month === b.month ? '' : `${b.month}월 `}${b.day}일${week === thisWeek ? ' · 이번 주' : ''}`;
}
// The heading follows the week on screen: this week, last week, or an older one.
const weekWord = (week: string, thisWeek: string) => week === thisWeek ? '이번 주' : week === addDays(thisWeek, -7) ? '지난주' : '이 주';
export const albumSummary = (v: AlbumCounts & { week: string }, thisWeek: string) => `${weekWord(v.week, thisWeek)}에 만난 장면 ${v.scenes.length}개${v.firstCount ? ` · 처음 만난 장면 ${v.firstCount}개` : ''}`;
export const albumCardLine = (v: AlbumCounts) => `만난 장면 ${v.scenes.length}개${v.firstCount ? ` · 처음 ${v.firstCount}개` : ''}`;
export const isAlbumSunday = (dayKey: string) => weekDays(dayKey)[6].key === dayKey;
