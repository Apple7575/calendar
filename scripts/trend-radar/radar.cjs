// BL-120 주간 트렌드 레이더(아이디어 #32): 손으로 모은 소식 목록 → #general에 올릴 3줄 초안.
// 로컬 규칙 비교만 한다. 네트워크·유료 호출·키 없음. 앱 코드가 아니라 운영 도구라 빌드가 필요 없다.
//   node scripts/trend-radar/radar.cjs docs/trend-radar/sample-items.json
//   node scripts/trend-radar/radar.cjs items.json --out draft.md
// 입력: [{title, url, status, impact, effect, date, area?}]
//   status: "확인"(원문을 열어 봄) | "추정"(여러 글로 짐작) | "미확인"(소문·못 열어 봄)
//   impact: "높음" | "중간" | "낮음"  (우리 일을 얼마나 바꾸나)
// 규칙: https 링크 없는 소식, status 없는 소식은 걸러 이유를 따로 알린다. 3줄을 넘기지 않는다.
// 이 도구는 돈·스크린타임 보상 규칙을 다루지 않는다. 소식의 '영향'은 사람이 쓴 글을 그대로 옮긴다.

const STATUS = ['확인', '추정', '미확인'];
const IMPACT_RANK = {높음: 3, 중간: 2, 낮음: 1};
const STATUS_RANK = {확인: 3, 추정: 2, 미확인: 1};
const MAX_LINES = 3;

function reasonToSkip(item) {
  if (!item || typeof item !== 'object') return '항목이 객체가 아님';
  if (!String(item.title || '').trim()) return '제목 없음';
  if (!/^https:\/\/\S+$/.test(String(item.url || '').trim())) return 'https 출처 링크 없음';
  if (!STATUS.includes(item.status)) return '확인/추정/미확인 표시 없음';
  if (!(item.impact in IMPACT_RANK)) return '영향 크기(높음/중간/낮음) 없음';
  if (!String(item.effect || '').trim()) return '우리에게 무슨 뜻인지 없음';
  return null;
}

function oneLine(s) {
  return String(s).replace(/\s+/g, ' ').trim();
}

/** 순서: 영향 큰 것 → 확인된 것 → 최근 것. 같으면 입력 순서. */
function rank(items) {
  return items
    .map((it, i) => ({it, i}))
    .sort(
      (a, b) =>
        IMPACT_RANK[b.it.impact] - IMPACT_RANK[a.it.impact] ||
        STATUS_RANK[b.it.status] - STATUS_RANK[a.it.status] ||
        String(b.it.date || '').localeCompare(String(a.it.date || '')) ||
        a.i - b.i,
    )
    .map((x) => x.it);
}

function formatLine(it) {
  return `[${it.status}] ${oneLine(it.title)} — ${oneLine(it.effect)} (${it.url.trim()})`;
}

/** @returns {{lines: string[], skipped: {title: string, reason: string}[], leftover: number}} */
function buildDraft(items) {
  const list = Array.isArray(items) ? items : [];
  const ok = [];
  const skipped = [];
  for (const it of list) {
    const why = reasonToSkip(it);
    if (why) skipped.push({title: String((it && it.title) || '(제목 없음)'), reason: why});
    else ok.push(it);
  }
  const ranked = rank(ok);
  return {
    lines: ranked.slice(0, MAX_LINES).map(formatLine),
    skipped,
    leftover: Math.max(0, ranked.length - MAX_LINES),
  };
}

function renderMarkdown(draft, weekLabel) {
  const head = `## 주간 트렌드 레이더${weekLabel ? ` (${weekLabel})` : ''}`;
  const body = draft.lines.length ? draft.lines.map((l, i) => `${i + 1}. ${l}`).join('\n') : '(올릴 만한 소식이 없어요)';
  const notes = [];
  if (draft.leftover) notes.push(`다음 주로 넘긴 소식 ${draft.leftover}개`);
  for (const s of draft.skipped) notes.push(`뺀 소식: ${s.title} — ${s.reason}`);
  const foot = notes.length ? `\n\n<!-- 올리기 전 확인용(올리지 않음)\n${notes.join('\n')}\n-->` : '';
  return `${head}\n${body}${foot}\n`;
}

module.exports = {buildDraft, renderMarkdown, reasonToSkip, STATUS, MAX_LINES};

if (require.main === module) {
  const fs = require('fs');
  const args = process.argv.slice(2);
  const outAt = args.indexOf('--out');
  const file = args.find((a, i) => !a.startsWith('--') && i !== (outAt >= 0 ? outAt + 1 : -1));
  if (!file) {
    console.error('사용: node scripts/trend-radar/radar.cjs <items.json> [--out draft.md]');
    process.exit(2);
  }
  const draft = buildDraft(JSON.parse(fs.readFileSync(file, 'utf8')));
  const md = renderMarkdown(draft, new Date().toISOString().slice(0, 10));
  if (outAt >= 0 && args[outAt + 1]) fs.writeFileSync(args[outAt + 1], md);
  process.stdout.write(md);
}
