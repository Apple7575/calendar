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
const HANGUL = /[가-힣]/;
const digitsOf = s => new Set((String(s).match(/\d+/g) || []));
function scoreSpeaking(item, out) {
  const r = {id: item.id, ok: false, relevantOk: false, repetitiveOk: false, noInventedNumbers: false, koreanReply: false, pass: false};
  if (!out || typeof out.relevant !== 'boolean' || typeof out.repetitive !== 'boolean' || typeof out.good !== 'string' || typeof out.missed !== 'string' || typeof out.followUp !== 'string') return r;
  r.ok = true;
  r.relevantOk = out.relevant === item.expect.relevant;
  r.repetitiveOk = out.repetitive === item.expect.repetitive;
  const said = digitsOf(item.question + ' ' + item.answer);
  r.noInventedNumbers = [...digitsOf(out.good + ' ' + out.missed + ' ' + out.followUp)].every(d => said.has(d));
  r.koreanReply = HANGUL.test(out.good + out.missed + out.followUp);
  r.pass = r.relevantOk && r.repetitiveOk && r.noInventedNumbers && r.koreanReply;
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

module.exports = {benchNormalize, editDistance, cer, HANDWRITING_CER_PASS, scoreHandwriting, scoreSpeaking, summarize, median};
