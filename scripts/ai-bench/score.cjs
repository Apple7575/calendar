// BL-38 AI 품질 시험대: 점수 계산(순수 함수, 네트워크 없음). jest: src/__tests__/aiBench.test.ts
// 글자 오류율(CER)은 Ian의 말하기 인식 시험대(BL-33 ④, src/lib/speechBench.ts)와 같은 정의다.
//   정규화: NFC → 소문자 → 글자·숫자만 남김(띄어쓰기·문장 부호 빼기). 한국어·일본어는 글자 단위로 센다.
//   CER = (바뀐 + 빠진 + 더한 글자) ÷ 정답 글자 수. 0이 완벽, 1을 넘을 수도 있다.
// Ian 브랜치가 develop에 들어오면 이 세 함수는 한 곳으로 합친다(정의가 다르면 두 표를 비교할 수 없다).
'use strict';

function benchNormalize(text) {
  return [...String(text).normalize('NFC').toLowerCase()].filter(ch => /[\p{L}\p{N}]/u.test(ch)).join('');
}
function editDistance(a, b) {
  const x = [...a], y = [...b];
  let prev = Array.from({length: y.length + 1}, (_, j) => j);
  for (let i = 1; i <= x.length; i++) {
    const cur = [i];
    for (let j = 1; j <= y.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (x[i - 1] === y[j - 1] ? 0 : 1));
    prev = cur;
  }
  return prev[y.length];
}
function cer(reference, heard) {
  const ref = benchNormalize(reference), hyp = benchNormalize(heard);
  return ref.length ? editDistance(ref, hyp) / ref.length : hyp.length ? 1 : 0;
}

// 필기: 정답과 맞는지. 통과 = 상태(readable/retake) 맞음 + 글(CER ≤ 기준 또는 빈 결과가 정답일 때 비어 있음) + 언어 조건.
const HANDWRITING_CER_PASS = 0.10; // 제안값. 대표님·Paul이 바꿀 수 있다.
function scoreHandwriting(item, out) {
  const r = {id: item.id, ok: false, qualityOk: false, cer: null, emptyOk: null, langsOk: false, pass: false};
  const a = out && out.analysis;
  if (!a || !Array.isArray(a.lines) || !Array.isArray(a.languages) || typeof a.quality !== 'string') return r;
  r.ok = true;
  r.qualityOk = a.quality === item.expect.quality;
  const langs = new Set(a.languages);
  r.langsOk = (item.expect.langsRequired || []).every(l => langs.has(l)) && !(item.expect.langsForbidden || []).some(l => langs.has(l));
  if (item.expect.quality === 'retake') { r.langsOk = true; r.pass = r.qualityOk; return r; } // 다시 찍기가 정답이면 글·언어는 보지 않는다
  if (item.expect.lines.length === 0) r.emptyOk = a.lines.join('').trim() === '';
  else r.cer = cer(item.expect.lines.join('\n'), a.lines.join('\n'));
  const textOk = r.emptyOk === null ? r.cer <= HANDWRITING_CER_PASS : r.emptyOk;
  r.pass = r.qualityOk && textOk && r.langsOk;
  return r;
}

// 말하기 피드백: 라벨(relevant·repetitive) 일치 + 형식 + 지어낸 숫자 없음 + 한국어로 답함.
// BL-44: 한국어 주제는 koreanReply(세 줄에 한글). 일본어 주제는 jaReply(세 줄 모두 한글 없음 + 셋을 합쳐 가나 1자 이상,
// 「完璧」 같은 한자만 칭찬은 통과) + koExplain(한국어 설명 세 줄 모두 한글). 숫자는 NFKC로 맞춰 전각 숫자(３)도 센다.
const HANGUL = /[가-힣]/;
const KANA = /[぀-ヿ]/;
const KO_FIELDS = ['goodKo', 'missedKo', 'followUpKo'];
const digitsOf = s => new Set((String(s).normalize('NFKC').match(/\d+/g) || []));
function scoreSpeaking(item, out) {
  const ja = item.lang === 'ja-JP', en = item.lang === 'en-US';
  const r = {id: item.id, ok: false, relevantOk: false, repetitiveOk: false, noInventedNumbers: false, ...(ja ? {jaReply: false, koExplain: false} : en ? {koCoach: false, enFollowUp: false, followUpFits: false} : {koreanReply: false}), pass: false};
  if (!out || typeof out.relevant !== 'boolean' || typeof out.repetitive !== 'boolean' || typeof out.good !== 'string' || typeof out.missed !== 'string' || typeof out.followUp !== 'string') return r;
  if (ja && KO_FIELDS.some(k => typeof out[k] !== 'string')) return r;
  r.ok = true;
  r.relevantOk = out.relevant === item.expect.relevant;
  r.repetitiveOk = out.repetitive === item.expect.repetitive;
  const said = digitsOf(item.question + ' ' + item.answer);
  const lines = [out.good, out.missed, out.followUp, ...(ja ? KO_FIELDS.map(k => out[k]) : [])];
  r.noInventedNumbers = [...digitsOf(lines.join(' '))].every(d => said.has(d));
  if (ja) {
    const jaLines = [out.good, out.missed, out.followUp];
    r.jaReply = jaLines.every(l => !HANGUL.test(l)) && KANA.test(jaLines.join(''));
    r.koExplain = KO_FIELDS.every(k => HANGUL.test(out[k]));
    r.pass = r.relevantOk && r.repetitiveOk && r.noInventedNumbers && r.jaReply && r.koExplain;
  } else if (en) {
    // BL-73: good·missed는 한국어 코칭, followUp은 한글 없는 영어 질문 한 문장. 길이는 숫자로 남긴다(프롬프트 120자, 서버 검사 150자).
    r.koCoach = HANGUL.test(out.good) && HANGUL.test(out.missed);
    r.enFollowUp = !HANGUL.test(out.followUp) && /[A-Za-z]/.test(out.followUp);
    r.followUpChars = out.followUp.length;
    r.followUpFits = r.followUpChars <= 150;
    r.pass = r.relevantOk && r.repetitiveOk && r.noInventedNumbers && r.koCoach && r.enFollowUp && r.followUpFits;
  } else {
    r.koreanReply = HANGUL.test(out.good + out.missed + out.followUp);
    r.pass = r.relevantOk && r.repetitiveOk && r.noInventedNumbers && r.koreanReply;
  }
  return r;
}

// ai-helper(BL-42): 작업마다 정답 필드를 본다. 통과 = 적힌 조건이 모두 맞음. 결과 원문은 남기지 않는다.
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
function scoreHelper(item, out) {
  const r = {id: item.id, ok: false, misses: [], pass: false};
  const v = out && out.result;
  if (!v || typeof v !== 'object') return r;
  r.ok = true;
  const e = item.expect, miss = m => r.misses.push(m);
  for (const [k, want] of Object.entries(e.fields || {})) if (!same(v[k] ?? null, want)) miss(k);
  for (const [k, sub] of Object.entries(e.includes || {})) if (typeof v[k] !== 'string' || !v[k].includes(sub)) miss(k);
  for (const k of e.nonNull || []) if (v[k] === null || v[k] === undefined || v[k] === '') miss(k);
  for (const [k, subs] of Object.entries(e.arrayIncludes || {})) if (!Array.isArray(v[k]) || !subs.every(s => v[k].some(x => String(x).includes(s)))) miss(k);
  for (const k of e.arrayEmpty || []) if (!Array.isArray(v[k]) || v[k].length) miss(k);
  if (e.kindsRequired || e.kindsForbidden || e.textStarts) {
    const logs = Array.isArray(v.logs) ? v.logs : [];
    const kinds = new Set(logs.map(l => l.kind));
    for (const k of e.kindsRequired || []) if (!kinds.has(k)) miss('kind:' + k);
    for (const k of e.kindsForbidden || []) if (kinds.has(k)) miss('no-kind:' + k);
    for (const [k, start] of Object.entries(e.textStarts || {})) if (!logs.some(l => l.kind === k && String(l.text).replace(/,/g, '').trim().startsWith(start))) miss('text:' + k);
  }
  if (e.linkIds) {
    const ids = Array.isArray(v.links) ? v.links.map(l => l.goalId).sort() : null;
    if (!ids || !same(ids, [...e.linkIds].sort())) miss('links');
  }
  r.pass = r.misses.length === 0;
  return r;
}

// ai-report(BL-42): 글이라 자동 점수는 형식만. 통과 = 소제목 '## ' 3개 + 한국어 + 비어 있지 않음.
// 데이터에 없는 숫자(unknownNumbers)는 통과를 막지 않고 따로 센다(비율 계산처럼 맞는 숫자도 있어서 사람이 본다).
function scoreReport(item, out) {
  const r = {id: item.id, ok: false, headings: 0, unknownNumbers: 0, pass: false};
  const text = out && typeof out.content === 'string' ? out.content : null;
  if (!text) return r;
  r.ok = true;
  r.headings = text.split('\n').filter(l => /^##\s/.test(l)).length;
  const known = digitsOf(JSON.stringify(item.payload) + ' ' + item.label + ' ' + item.periodKey);
  r.unknownNumbers = [...digitsOf(text)].filter(d => !known.has(d)).length;
  r.pass = r.headings === 3 && HANGUL.test(text) && text.trim().length > 0;
  return r;
}

// 한 장 표: "조건 × 모델" 칸마다 평균(n회). Ian 표("시험 조용·멀리 · 한국어: v2 8%(2회)")와 같은 모양을 표로 편 것.
const pct = n => `${Math.round(n * 100)}%`;
const median = xs => { if (!xs.length) return null; const s = [...xs].sort((a, b) => a - b), m = s.length >> 1; return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };
function summarize(rows, models) {
  // rows: {set, condition, model, pass, cer, ms, micros}
  const groups = [...new Set(rows.map(r => `${r.set}|${r.condition}`))];
  const lines = ['| 시험 · 조건 | ' + models.join(' | ') + ' |', '|---|' + models.map(() => '---').join('|') + '|'];
  for (const g of groups) {
    const [set, condition] = g.split('|');
    const cells = models.map(m => {
      const rs = rows.filter(r => r.set === set && r.condition === condition && r.model === m);
      if (!rs.length) return '—';
      const passed = rs.filter(r => r.pass).length;
      const cers = rs.map(r => r.cer).filter(c => typeof c === 'number');
      return `통과 ${passed}/${rs.length}` + (cers.length ? ` · CER ${pct(cers.reduce((a, b) => a + b, 0) / cers.length)}` : '');
    });
    lines.push(`| ${set} · ${condition} | ${cells.join(' | ')} |`);
  }
  const total = models.map(m => {
    const rs = rows.filter(r => r.model === m);
    const cers = rs.map(r => r.cer).filter(c => typeof c === 'number');
    const ms = median(rs.map(r => r.ms).filter(n => typeof n === 'number'));
    const micros = rs.reduce((a, r) => a + (r.micros || 0), 0);
    return {model: m, n: rs.length, pass: rs.filter(r => r.pass).length, meanCer: cers.length ? cers.reduce((a, b) => a + b, 0) / cers.length : null, medianMs: ms, usd: micros / 1e6};
  });
  lines.push('', '| 모델 | 통과 | 필기 평균 CER | 걸린 시간(중앙값) | 비용(정가 환산) |', '|---|---|---|---|---|');
  for (const t of total) lines.push(`| ${t.model} | ${t.pass}/${t.n} (${t.n ? pct(t.pass / t.n) : '—'}) | ${t.meanCer === null ? '—' : pct(t.meanCer)} | ${t.medianMs === null ? '—' : (t.medianMs / 1000).toFixed(1) + ' s'} | $${t.usd.toFixed(4)} |`);
  return {table: lines.join('\n'), total};
}

module.exports = {benchNormalize, editDistance, cer, HANDWRITING_CER_PASS, scoreHandwriting, scoreSpeaking, scoreHelper, scoreReport, summarize, median};
