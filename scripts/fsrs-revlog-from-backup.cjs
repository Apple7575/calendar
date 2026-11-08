#!/usr/bin/env node
'use strict';
// BL-88: 앱 백업의 복습 기록을 FSRS 최적화기 입력(CSV)으로 바꾼다. PC에서만 쓰고 앱에는 들어가지 않는다.
//   개수만 보기: node scripts/fsrs-revlog-from-backup.cjs --count <백업.json>
//   CSV 만들기:  node scripts/fsrs-revlog-from-backup.cjs <백업.json> <저장소 밖 경로.csv>
// 낱말·덱·계정은 내보내지 않는다. 카드는 처음 나온 순서의 번호(1, 2, ...)로만 쓴다.
const fs = require('fs');

const HEADER = 'card_id,review_time,review_rating,review_state,review_duration';

function usable(e) {
  return typeof e.wordId === 'string' && e.wordId !== ''
    && typeof e.day === 'string' && e.day !== ''
    && Number.isFinite(Date.parse(e.at))
    && [1, 2, 3, 4].includes(e.grade)
    && !!e.before && Number.isInteger(e.before.state);
}

function toRevlog(events) {
  const seen = new Set();
  const kept = [];
  let voided = 0;
  let skipped = 0;
  for (const e of Array.isArray(events) ? events : []) {
    if (!e || typeof e !== 'object' || typeof e.id !== 'string' || e.id === '') { skipped++; continue; }
    if (seen.has(e.id)) continue;
    seen.add(e.id);
    if (!usable(e)) { skipped++; continue; }
    if (e.voidedAt) { voided++; continue; }
    kept.push(e);
  }
  kept.sort((a, b) => Date.parse(a.at) - Date.parse(b.at));

  const cardNumber = new Map();
  const cardDays = new Map();
  const days = new Set();
  const rows = kept.map((e) => {
    if (!cardNumber.has(e.wordId)) { cardNumber.set(e.wordId, cardNumber.size + 1); cardDays.set(e.wordId, new Set()); }
    cardDays.get(e.wordId).add(e.day);
    days.add(e.day);
    return {
      card_id: cardNumber.get(e.wordId),
      review_time: Date.parse(e.at),
      review_rating: e.grade,
      review_state: e.before.state,
      review_duration: Number.isFinite(e.seconds) && e.seconds > 0 ? Math.round(e.seconds * 1000) : 0,
    };
  });
  const cardsOnTwoDays = [...cardDays.values()].filter((d) => d.size >= 2).length;
  return { rows, voided, skipped, cards: cardNumber.size, cardsOnTwoDays, days: days.size };
}

const toCsv = (rows) => [HEADER, ...rows.map((r) => [r.card_id, r.review_time, r.review_rating, r.review_state, r.review_duration].join(','))].join('\n') + '\n';
const countLine = (r) => `reviews=${r.rows.length} voided=${r.voided} skipped=${r.skipped} cards=${r.cards} cardsOnTwoDays=${r.cardsOnTwoDays} days=${r.days}`;

function fail(message) {
  console.error(message);
  process.exit(1);
}

function readBackup(path) {
  let backup;
  // 오류 문구에 파일 내용이 섞여 나오지 않게 원래 오류는 출력하지 않는다.
  try { backup = JSON.parse(fs.readFileSync(path, 'utf8')); } catch { fail('백업 파일을 읽지 못했어요.'); }
  if (!backup || backup.schema !== 'routine.backup.v1' || !backup.data) fail('routine.backup.v1 백업 파일이 아니에요.');
  return backup.data;
}

function main(args) {
  if (args[0] === '--count' && args.length === 2) {
    console.log(countLine(toRevlog(readBackup(args[1]).reviewHistory)));
    return;
  }
  if (args.length !== 2 || args[0].startsWith('--')) fail('사용법: --count <백업.json> 또는 <백업.json> <저장할.csv>');
  const result = toRevlog(readBackup(args[0]).reviewHistory);
  fs.writeFileSync(args[1], toCsv(result.rows));
  console.log(countLine(result));
}

if (require.main === module) main(process.argv.slice(2));
module.exports = { toRevlog };
