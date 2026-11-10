// BL-122(#12): 조건 맞는 새 공고만 거르는 순수 함수. 네트워크·파일 없음. 개인정보·로그인 없음.
'use strict';

const decode = (s) => String(s || '')
  .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const plain = (s) => decode(decode(s)).replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

// 두 보드의 모양을 하나로 맞춘다: {key,company,title,place,url,text,pay}
function fromGreenhouse(source, body) {
  return ((body && body.jobs) || []).map((j) => ({
    key: `gh:${source.token}:${j.id}`, company: source.name, title: j.title || '',
    place: (j.location && j.location.name) || '', url: j.absolute_url || '', text: plain(j.content), pay: '',
  }));
}
function fromAshby(source, body) {
  return ((body && body.jobs) || []).filter((j) => j.isListed !== false).map((j) => ({
    key: `ab:${source.token}:${j.id}`, company: source.name, title: j.title || '',
    place: [j.location, j.isRemote ? 'Remote' : '', j.address && j.address.postalAddress && j.address.postalAddress.addressCountry].filter(Boolean).join(' / '),
    url: j.jobUrl || '', text: String(j.descriptionPlain || plain(j.descriptionHtml)),
    pay: (j.compensation && j.compensation.compensationTierSummary) || '',
  }));
}
const NORMALIZE = { greenhouse: fromGreenhouse, ashby: fromAshby };

// "3+ years", "5 years of experience", "2-4 years" 에서 가장 작은 요구 연수. 없으면 null.
function minYears(text) {
  const out = [];
  const re = /(\d{1,2})\s*(?:\+|-|–|to)?\s*(?:\d{1,2}\s*)?(?:\+\s*)?years?(?:['’]s)?\s+(?:of\s+)?(?:\w+\s+){0,3}?(?:experience|exp)/gi;
  let m;
  while ((m = re.exec(text))) { const n = Number(m[1]); if (n >= 0 && n <= 20) out.push(n); }
  return out.length ? Math.min(...out) : null;
}

// 스폰서: 'no' = 불가 문구, 'yes' = 지원 문구, 'unknown'
function sponsor(text) {
  const t = text.toLowerCase();
  if (/(unable|not (?:able|eligible|willing)|cannot|can't|won't|will not|do not|does not|don't|no)\s+(?:to\s+)?(?:\w+\s+){0,3}?(?:sponsor|sponsorship)/.test(t)
    || /sponsorship (?:is )?not (?:available|offered|provided)/.test(t)) return 'no';
  if (/(we (?:do )?sponsor|sponsor(?:s|ship)? (?:is )?(?:available|offered|provided)|visa sponsorship|sponsor (?:visas?|work))/.test(t)) return 'yes';
  return 'unknown';
}

// 한 공고를 판정한다. {ok, why, ...표시값}
function judge(job, cfg) {
  const title = job.title.toLowerCase();
  if (!(cfg.titleInclude || []).some((w) => title.includes(w.toLowerCase()))) return { ok: false, why: '직무 아님' };
  const bad = (cfg.titleExclude || []).find((w) => title.includes(w.toLowerCase()));
  if (bad) return { ok: false, why: `제외 직무(${bad})` };
  if (cfg.rejectSeniorTitle && /\b(senior|sr\.?|lead)\b/.test(title)) return { ok: false, why: '시니어 직함' };
  const place = job.place.toLowerCase();
  if (place && !(cfg.places || []).some((w) => place.includes(w.toLowerCase()))) return { ok: false, why: '지역 밖' };
  const spon = sponsor(job.text);
  if (spon === 'no') return { ok: false, why: '스폰서 불가 문구' };
  const years = minYears(job.text);
  if (years !== null && cfg.maxYears != null && years > cfg.maxYears) return { ok: false, why: `경력 ${years}년+` };
  return { ok: true, years, sponsor: spon };
}

// jobs 전체 → 새로 맞는 것만. seen 은 이미 본 key 집합(배열 가능).
function pickNew(jobs, cfg, seen) {
  const known = new Set(seen || []);
  const fresh = [], dropped = {};
  const unique = new Map(jobs.map((j) => [j.key, j]));
  for (const j of unique.values()) {
    if (known.has(j.key)) continue;
    const r = judge(j, cfg);
    if (r.ok) fresh.push({ ...j, years: r.years, sponsor: r.sponsor });
    else dropped[r.why.replace(/\(.*\)|\d+년\+/g, '').trim()] = (dropped[r.why.replace(/\(.*\)|\d+년\+/g, '').trim()] || 0) + 1;
  }
  // 요구 경력이 적은 것부터(적혀 있지 않으면 2년 취급). 못 보여 준 것은 본 목록에 안 넣어 다음 아침에 나온다.
  const yr = (j) => (j.years == null ? 2 : j.years);
  fresh.sort((a, b) => yr(a) - yr(b) || a.company.localeCompare(b.company) || a.title.localeCompare(b.title));
  return { fresh, dropped };
}

const cell = (s) => String(s || '').replace(/\|/g, '/').replace(/\s+/g, ' ');
function digestMarkdown(date, picked, cfg, failed) {
  const rows = picked.fresh.slice(0, cfg.maxRows || 15);
  const spon = { yes: '공고에 지원 문구', unknown: '문구 없음(직접 확인)' };
  const L = [`# 새 공고 ${date} — ${picked.fresh.length}개`, '',
    '공개 채용 데이터만 읽음(가입·로그인·개인정보 없음). 스폰서 "문구 없음"은 해 준다는 뜻이 아닙니다. 지원 전에 직접 물어보세요.', ''];
  if (!rows.length) L.push('조건에 맞는 새 공고가 없습니다.', '');
  else {
    L.push('| 회사 | 직무 | 지역 | 요구 경력 | 연봉 | 스폰서 | 링크 |', '|---|---|---|---|---|---|---|');
    for (const j of rows) L.push(`| ${cell(j.company)} | ${cell(j.title)} | ${cell(j.place)} | ${j.years == null ? '적혀 있지 않음' : j.years + '년+'} | ${cell(j.pay) || '공고에 없음'} | ${spon[j.sponsor]} | ${j.url} |`);
    if (picked.fresh.length > rows.length) L.push('', `(${picked.fresh.length - rows.length}개 더 있음 — config.json 의 maxRows 를 올리세요. 다음 아침에 이어서 나옵니다)`);
    L.push('');
  }
  const d = Object.entries(picked.dropped).map(([k, v]) => `${k} ${v}`).join(', ');
  if (d) L.push(`걸러낸 것: ${d}`, '');
  if (failed && failed.length) L.push(`읽지 못한 회사: ${failed.join(', ')} (다음 실행에 다시 시도)`, '');
  return L.join('\n');
}

module.exports = { plain, fromGreenhouse, fromAshby, NORMALIZE, minYears, sponsor, judge, pickNew, digestMarkdown };
