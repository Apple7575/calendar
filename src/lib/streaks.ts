// 일기 작성 스트릭/통계 순수 로직 — jest 단위 테스트 대상.

import { addDays } from "./dateUtils";

/**
 * 복구 허용 스트릭: 하루는 빠져도 그 다음날 다시 하면 이어진다.
 * (이틀 연속 빠지면 끊김. 빠진 날 자체는 세지 않는다)
 */
export function computeStreakWithRecovery(dateKeys: string[], today: string): number {
  const set = new Set(dateKeys);
  let cursor = set.has(today) ? today : addDays(today, -1);
  if (!set.has(cursor)) return 0;
  let streak = 0;
  let missedOnce = false;
  for (;;) {
    if (set.has(cursor)) {
      streak++;
      missedOnce = false;
    } else if (!missedOnce) {
      missedOnce = true;
    } else {
      break;
    }
    cursor = addDays(cursor, -1);
  }
  return streak;
}

export type StreakRescue = "none" | "open" | "done";

/**
 * 연속 실천 숫자 (BL-126, 결정 #74). 앱과 위젯이 함께 쓰는 유일한 계산이다.
 * 하루 빠진 다음 날 2배를 끝내면(rescueDays) 이어지고 횟수 제한은 없다. 이틀 연속 빠지면 끊긴다.
 * 이어지면 빠진 날도 함께 센다(결정 #76: 12일이 14일이 된다).
 * 어제 빠졌고 오늘 아직 2배 전이면 rescue는 "open"이고, 오늘이 끝날 때까지 그 전 날들의 숫자를 그대로 둔다.
 */
export function streakWithRescue(
  dateKeys: string[],
  rescueDays: string[],
  today: string
): { current: number; rescue: StreakRescue } {
  const done = new Set(dateKeys);
  const rescued = new Set(rescueDays);
  const joins = (day: string) => rescued.has(day) && done.has(addDays(day, -2));
  const chain = (from: string) => {
    let count = 0;
    let cursor = from;
    while (done.has(cursor)) {
      count++;
      const before = addDays(cursor, -1);
      if (done.has(before) || !joins(cursor)) {
        cursor = before;
      } else {
        count++;
        cursor = addDays(cursor, -2);
      }
    }
    return count;
  };
  const yesterday = addDays(today, -1);
  if (done.has(yesterday)) return { current: chain(done.has(today) ? today : yesterday), rescue: "none" };
  if (done.has(today) && joins(today)) return { current: chain(today), rescue: "done" };
  const held = addDays(today, -2);
  if (done.has(held)) return { current: chain(held), rescue: "open" };
  return { current: done.has(today) ? 1 : 0, rescue: "none" };
}

/**
 * 연속 작성일 수.
 * 오늘 썼으면 오늘부터, 아직 안 썼으면 어제까지의 연속 기록을 센다
 * (하루가 끝나기 전엔 스트릭이 깨진 것으로 보지 않는다).
 */
export function computeStreak(diaryDates: string[], today: string): number {
  const set = new Set(diaryDates);
  let cursor = set.has(today) ? today : addDays(today, -1);
  let streak = 0;
  while (set.has(cursor)) {
    streak++;
    cursor = addDays(cursor, -1);
  }
  return streak;
}

/** 해당 월("YYYY-MM")에 일기를 쓴 날 수 */
export function countInMonth(diaryDates: string[], monthKey: string): number {
  return new Set(diaryDates.filter((d) => d.startsWith(monthKey))).size;
}
