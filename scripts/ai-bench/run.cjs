// BL-38 / BL-42 AI 품질 시험대. 모델을 바꾸기 전에 같은 시험 세트로 정확도·걸린 시간·비용을 한 장으로 비교한다.
//
//   node scripts/ai-bench/run.cjs                          dry-run(기본): API를 부르지 않는다. 세트·요청 모양·점수 계산·예상 비용만 확인
//   node scripts/ai-bench/run.cjs --phase 1                필기 1차 10장 + 말하기 20개만
//   node scripts/ai-bench/run.cjs --sets helper,report     ai-helper·ai-report 세트(BL-42). 기본은 handwriting,speaking
//   node scripts/ai-bench/run.cjs --models gpt-5-mini,gpt-5.4-mini-2026-03-17
//   node scripts/ai-bench/run.cjs --probe --run --approved "..."    모델마다 짧은 확인 1건만
//   node scripts/ai-bench/run.cjs --run --approved "<대표님 승인 메모>"   실제 호출. OPENAI_API_KEY 환경변수 필요
//
// 서버 코드를 시험용으로 바꾸지 않는다: 실제 Edge Function(index.ts)을 check-handwriting-edge.cjs처럼 typescript로 읽어 그대로 돌리고,
// 로그인·집계(meter)·DB만 가짜로 둔다. 그래서 프롬프트·스키마·검사·reasoning_effort가 운영과 같다. 모델은 운영과 같은 방법
// (_shared/models.ts의 환경값 HANDWRITING_MODEL·SPEAKING_MODEL·HELPER_MODEL·REPORT_*_MODEL)으로 바꾼다.
// 비용은 운영 집계와 같은 _shared/aiUsage.ts(PRICES·costMicros)로 센다.
// 남기는 것: 숫자만(통과·CER·시간·비용). 모델이 읽은 글·피드백 원문은 파일에 쓰지 않는다. 키는 출력하지 않는다.
// 예외: ai-report 글은 사람이 블라인드로 비교해야 해서 private/report-review/(gitignore)에만 쓴다. 데이터는 지어낸 연습용이다.
'use strict';
const fs = require('fs'), path = require('path');
const {scoreHandwriting, scoreSpeaking, scoreHelper, scoreReport, summarize} = require('./score.cjs');
const {usage, models, loadFunction, post} = require('./edge.cjs');

const HERE = __dirname;
const PRIVATE = path.join(HERE, 'private');          // 사진·리포트 비교본. .gitignore. 시험 뒤 지운다
const RESULTS = path.join(HERE, 'results');          // 숫자 표만
const MAX_CALLS = 80;                                // 한 번 실행의 호출 상한
const BUDGET_USD = 0.50;                             // 정가 환산 예산(제안값). 다음 1건 최악 비용을 더해 넘으면 보내지 않는다
const DEFAULT_MODELS = ['gpt-5-mini', 'gpt-5.4-mini-2026-03-17'];
const LONGEST = 2200;                                // 앱(src/lib/handwritingPhoto.ts)과 같은 긴 변 상한

const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1]; };
const RUN = process.argv.includes('--run');
const APPROVED = arg('--approved');
const PHASE = Number(arg('--phase') || 2);
const MODELS = (arg('--models') || DEFAULT_MODELS.join(',')).split(',').map(s => s.trim()).filter(Boolean);
const SET_NAMES = (arg('--sets') || 'handwriting,speaking').split(',').map(s => s.trim()).filter(Boolean);
// reasoning_effort는 운영 함수가 _shared/models.ts(effortFor)로 모델마다 고른다(BL-42). --effort 모델=값 은 운영과 다른 값을 따로 재 볼 때만 쓴다.
const EFFORT = Object.fromEntries((arg('--effort') || '').split(',').filter(Boolean).map(p => p.split('=').map(s => s.trim())).filter(([m]) => MODELS.includes(m)));
const PROBE = process.argv.includes('--probe');          // 모델마다 짧은 1건만. 사진 필요 없음(말하기·도우미가 먼저)
const ONLY = arg('--only') ? new Set(arg('--only').split(',').map(s => s.trim())) : null; // 이 id들만(다시 재기용)
const BUDGET = Math.min(Number(arg('--budget') || BUDGET_USD), BUDGET_USD); // 낮추기만 된다
const FAKE_REJECT = RUN ? null : arg('--fake-reject');   // dry-run 전용: 이 모델은 400으로 거절된 척(멈춤 확인용)
const IMAGE_TOKENS = 2940; // 사진 1장 입력 토큰 추정. gpt-5.4-mini high, 2,200px ≈ 2,500패치 × 1.2(Kai, vision 문서). 다른 모델은 확인 못 함 → 같은 값

async function photoBase64(id) {
  const file = path.join(PRIVATE, id + '.jpg');
  if (!fs.existsSync(file)) return null;
  const Jimp = require('jimp-compact');
  const img = await Jimp.read(file);                 // EXIF 방향은 jimp가 바로 세운다
  const {width, height} = img.bitmap;
  if (Math.max(width, height) > LONGEST) img.resize(width >= height ? LONGEST : Jimp.AUTO, width >= height ? Jimp.AUTO : LONGEST);
  return (await img.quality(80).getBufferAsync(Jimp.MIME_JPEG)).toString('base64');
}

// 세트마다: 파일, 부를 함수, 보낼 몸통, 점수, dry-run 가짜 답(정답 그대로), 운영 요청이 지켜야 할 모양.
const SETS = {
  handwriting: {
    file: 'handwriting-set.json', fn: 'handwriting-study', label: '필기', image: true, expectShape: {store: true, strict: true},
    condition: it => it.condition, filter: it => !it.phase || it.phase <= PHASE,
    body: (it, photos) => ({image: RUN ? photos[it.id] : 'A'.repeat(200)}),
    score: scoreHandwriting,
    fake: it => ({lines: it.expect.lines, languages: it.expect.langsRequired || [], quality: it.expect.quality, message: '확인'}),
    validate: it => [!['readable', 'retake'].includes(it.expect.quality) && 'quality', it.expect.quality === 'retake' && it.expect.lines.length && 'retake인데 정답 줄', (!Array.isArray(it.expect.lines) || it.expect.lines.some(l => typeof l !== 'string' || !l.trim())) && 'lines'],
  },
  speaking: {
    file: 'speaking-set.json', fn: 'speaking-coach', label: '말하기', expectShape: {store: true, strict: true},
    condition: it => it.tag,
    body: it => ({mode: 'feedback', question: it.question, answer: it.answer, language: it.lang, ...(it.coach ? {coach: it.coach} : {})}),
    score: scoreSpeaking,
    // BL-44: 일본어 주제는 일본어 세 줄 + 한국어 설명 세 줄(서버 스키마와 같게).
    fake: it => it.lang === 'ja-JP'
      ? {good: '質問に合わせて話せました。', missed: '理由を一つ足すといいです。', followUp: 'そのとき、どうしましたか？', goodKo: '질문에 맞게 말했어요.', missedKo: '이유를 하나 더 말하면 좋아요.', followUpKo: '그때 어떻게 했나요?', relevant: it.expect.relevant, repetitive: it.expect.repetitive}
      : {good: '질문에 맞게 말했어요.', missed: '이유를 하나 더 말하면 좋아요.', followUp: '그때 어떻게 했나요?', relevant: it.expect.relevant, repetitive: it.expect.repetitive},
    validate: it => [(typeof it.expect.relevant !== 'boolean' || typeof it.expect.repetitive !== 'boolean') && '라벨', (!it.question || it.question.length > 300 || !it.answer || it.answer.length > 3010) && '길이(서버 MAX와 같게)', !['ko-KR', 'ja-JP'].includes(it.lang) && 'lang'],
  },
  helper: {
    file: 'helper-set.json', fn: 'ai-helper', label: '도우미', expectShape: {store: true, strict: true},
    condition: it => it.tag,
    body: it => ({task: it.task, input: it.input}),
    score: scoreHelper,
    fake: it => {
      const e = it.expect, v = {...(e.fields || {})};
      for (const [k, sub] of Object.entries(e.includes || {})) v[k] = sub;
      for (const k of e.nonNull || []) v[k] = '있음';
      for (const [k, subs] of Object.entries(e.arrayIncludes || {})) v[k] = subs;
      for (const k of e.arrayEmpty || []) v[k] = [];
      if (it.task === 'parse_event') Object.assign(v, {endTime: v.endTime ?? null, allDay: v.allDay ?? false, repeat: v.repeat ?? null, reminderMinutes: v.reminderMinutes ?? null, startTime: v.startTime ?? null});
      if (it.task === 'diary_dictation') Object.assign(v, {people: v.people ?? [], content: '', gratitude: v.gratitude ?? null});
      if (e.kindsRequired) return {logs: e.kindsRequired.map(k => ({kind: k, text: (e.textStarts || {})[k] || '기록'}))};
      if (e.linkIds) return {links: e.linkIds.map(id => ({goalId: id, note: '진전'}))};
      return v;
    },
    validate: it => [!it.task && 'task', !it.input && 'input', !it.expect && 'expect'],
  },
  report: {
    file: 'report-set.json', fn: 'ai-report', label: '리포트', expectShape: {store: true, strict: false},
    condition: it => it.tag,
    body: it => ({type: it.type, periodKey: it.periodKey, label: it.label, payload: it.payload, force: true}),
    score: scoreReport,
    fake: () => '## 돌아보기\n기록이 이어졌어요.\n\n## 리듬\n일기를 꾸준히 썼어요.\n\n## 다음을 위해\n작게 시작해요.',
    validate: it => [!it.type && 'type', !it.payload && 'payload'],
  },
};
// BL-73: 영어 면접 꼬리 질문. 말하기와 같은 함수·채점이고 세트만 따로(--sets english, 3개). 기본 말하기 20개는 그대로.
SETS.english = {
  ...SETS.speaking, file: 'english-set.json', label: '영어 면접',
  fake: it => ({good: '측정 방법을 먼저 말했어요.', missed: '본인이 한 일과 팀이 한 일을 나누어 말하지 않았어요.', followUp: 'What would you do differently next time?', relevant: it.expect.relevant, repetitive: it.expect.repetitive}),
  validate: it => [...SETS.speaking.validate({...it, lang: 'ko-KR'}), it.lang !== 'en-US' && 'lang'],
};

async function main() {
  const unknownSets = SET_NAMES.filter(n => !SETS[n]);
  if (unknownSets.length) throw Error('모르는 세트: ' + unknownSets.join(', ') + ' (handwriting, speaking, helper, report)');
  const items = [];
  for (const name of SET_NAMES) {
    const def = SETS[name];
    const list = JSON.parse(fs.readFileSync(path.join(HERE, def.file), 'utf8')).items.filter(def.filter || (() => true));
    for (const it of list) if (!ONLY || ONLY.has(it.id)) items.push({...it, set: name});
  }
  const errors = [];
  const ids = new Set();
  for (const it of items) {
    if (ids.has(it.id)) errors.push('id 중복 ' + it.id); ids.add(it.id);
    for (const e of SETS[it.set].validate(it)) if (e) errors.push(`${it.id} ${e}`);
  }
  if (errors.length) throw Error('세트 오류: ' + errors.join(', '));
  const unknownPrice = MODELS.filter(m => !usage.PRICES[m]);
  if (unknownPrice.length) console.warn('가격표(_shared/aiUsage.ts)에 없는 모델: ' + unknownPrice.join(', ') + ' → 가장 비싼 값으로 셉니다');

  // 순서: ① 모델마다 짧은 확인 1건(사진 없는 세트의 첫 건)을 먼저 → 거절된 모델은 나머지를 보내지 않는다(Paul ①). ② 나머지(사진은 맨 뒤).
  const cheap = items.filter(it => !SETS[it.set].image), costly = items.filter(it => SETS[it.set].image);
  const probe = (cheap.length ? cheap : costly).slice(0, 1);
  const rest = PROBE ? [] : [...cheap, ...costly].filter(it => it !== probe[0]);
  const planned = (probe.length + rest.length) * MODELS.length;
  const hw = [...probe, ...rest].filter(it => it.set === 'handwriting');
  const photos = {};
  for (const it of hw) photos[it.id] = await photoBase64(it.id); // dry-run에서도 줄이기까지 해 본다(API 없음)
  const missing = hw.filter(it => !photos[it.id]).map(it => it.id);

  if (RUN) {
    if (!APPROVED) throw Error('--approved "<대표님 승인 메모>" 없이 실제 호출하지 않아요.');
    if (!process.env.OPENAI_API_KEY) throw Error('OPENAI_API_KEY가 없어요. 요청을 보내지 않았어요.');
    if (missing.length) throw Error('사진이 없어요: ' + missing.join(', ') + ' (private/<id>.jpg)');
    if (planned > MAX_CALLS) throw Error(`호출 ${planned}회는 상한 ${MAX_CALLS}회를 넘어요. --sets나 --phase로 나눠 주세요.`);
  }

  let model = MODELS[0], current = null, calls = 0, sent = 0, spentMicros = 0, lastMicros = 0, lastMs = null, stop = null, upstream = null;
  let lastOut = null, lastFinish = null, lastMax = null; // 출력 토큰 수·끝난 이유·요청한 max_completion_tokens(숫자만, Sophie 리뷰: 한도 여유 재기)
  const rejected = {};       // 모델 → OpenAI가 요청을 거절한 이유. 그 모델의 나머지 건은 보내지 않는다(Kai 리뷰 1)
  const shapeIssues = new Set();
  const effortSeen = {};     // 모델 → 실제로 보낸 reasoning_effort
  const env = () => ({
    OPENAI_API_KEY: RUN ? process.env.OPENAI_API_KEY : 'dry-run-not-a-key',
    SUPABASE_URL: 'https://bench.invalid', SUPABASE_ANON_KEY: 'bench', SUPABASE_SERVICE_ROLE_KEY: 'bench',
    ...Object.fromEntries(Object.values(models.MODEL_ENV).map(name => [name, model])),
  });
  const call = async (url, options) => {
    let body = JSON.parse(options.body);
    // 요청 모양: 운영 함수가 고른 모델이 맞는지, 이 세트가 지켜야 할 store:false·strict 스키마가 있는지
    const shape = SETS[current.set].expectShape;
    if (url !== 'https://api.openai.com/v1/chat/completions' || body.model !== model) shapeIssues.add(`${current.set}: 모델/주소가 다름`);
    if (shape.store && body.store !== false) shapeIssues.add(`${current.set}: store:false 없음`);
    if (shape.strict && body.response_format?.json_schema?.strict !== true) shapeIssues.add(`${current.set}: strict 스키마 없음`);
    if (EFFORT[model]) { body = {...body, reasoning_effort: EFFORT[model]}; options = {...options, body: JSON.stringify(body)}; } // 운영과 다름: 표에 적는다
    (effortSeen[model] ||= new Set()).add(body.reasoning_effort ?? '(보내지 않음)');
    // 다음 1건의 최악 비용(입력 추정 + 최대 출력 토큰 전부)을 더해도 예산 안일 때만 보낸다(Kai 리뷰 4: 마지막 1건 넘침 막기)
    const estIn = Math.ceil(JSON.stringify(body.messages).length / 2) + (SETS[current.set].image ? IMAGE_TOKENS : 0);
    const worst = usage.costMicros(model, estIn, body.max_completion_tokens || 0);
    lastMax = body.max_completion_tokens || null;
    // 함수가 예외를 502로 바꿔 버리므로, 멈춤은 stop 표시로 바깥 반복에 알린다
    if (sent >= MAX_CALLS) { stop = `호출 상한 ${MAX_CALLS}회`; throw Error(stop); }
    if ((spentMicros + worst) / 1e6 > BUDGET) { stop = `예산 $${BUDGET}(다음 1건 최악 $${(worst / 1e6).toFixed(3)}를 더하면 넘음)`; throw Error(stop); }
    sent++;
    if (!RUN) {
      lastMs = null; upstream = null;
      if (FAKE_REJECT === model) { upstream = 'HTTP 400 reasoning_effort (가짜)'; return Response.json({error: {code: 'unsupported_value', param: 'reasoning_effort'}}, {status: 400}); }
      const fake = SETS[current.set].fake(current);
      const tokensOut = SETS[current.set].image ? 400 : current.set === 'report' ? 1500 : 300;
      return Response.json({choices: [{finish_reason: 'stop', message: {content: typeof fake === 'string' ? fake : JSON.stringify(fake)}}], usage: {prompt_tokens: estIn, completion_tokens: tokensOut}});
    }
    calls++;
    const t0 = Date.now();
    const res = await fetch(url, options);
    lastMs = Date.now() - t0;
    upstream = null;
    if (res.status >= 400 && res.status < 500 && res.status !== 429) {
      // 요청 자체가 거절됨(예: 모델이 받지 않는 값). 오류 코드·항목 이름만 남긴다(메시지 원문은 쓰지 않음)
      const e = await res.clone().json().catch(() => ({}));
      upstream = `HTTP ${res.status} ${e?.error?.param || ''} ${e?.error?.code || ''}`.trim();
    }
    return res;
  };
  const onRecord = (m, body) => {
    const u = usage.readUsage(body); lastMicros = usage.costMicros(m, u.tokensIn, u.tokensOut); spentMicros += lastMicros;
    lastOut = u.tokensOut || null; lastFinish = body?.choices?.[0]?.finish_reason ?? null; // 출력 토큰엔 생각(reasoning) 토큰도 들어간다
  };
  const handlers = Object.fromEntries(SET_NAMES.map(n => [n, loadFunction(SETS[n].fn, {env, call, onRecord})]));

  const rows = [], reviews = [], unknownNumbers = [];
  sending: for (const group of [probe, rest]) for (const m of MODELS) {
    model = m;
    for (const it of group) {
      if (rejected[m]) break;
      current = it; lastMicros = 0; lastMs = null; lastOut = null; lastFinish = null; lastMax = null;
      const def = SETS[it.set];
      const res = await handlers[it.set](post(def.body(it, photos)));
      let out = res.ok ? await res.json() : null;
      if (stop) break; // 이번 건은 보내지 않았으니 표에 넣지 않는다
      if (upstream) rejected[m] = upstream;
      const s = def.score(it, out);
      // 떨어진 검사 이름만 남긴다(값·원문은 남기지 않음). 예: relevantOk, koreanReply, misses:date
      const fails = s.pass ? [] : !s.ok ? [`응답 없음/형식(http${res.status})`]
        : [...Object.entries(s).filter(([k, v]) => v === false && k !== 'pass').map(([k]) => k), ...(s.misses || []).map(x => 'miss:' + x), ...(typeof s.cer === 'number' ? [`cer ${Math.round(s.cer * 100)}%`] : [])];
      if (lastFinish === 'length') fails.push('출력 한도에서 잘림');
      rows.push({set: def.label, condition: def.condition(it), model: m, id: it.id, status: res.status, pass: s.pass, cer: s.cer ?? null, ms: lastMs, micros: lastMicros, fails, tokensOut: lastOut, maxTokens: lastMax, finish: lastFinish, followUpChars: s.followUpChars ?? null});
      if (it.set === 'report' && s.unknownNumbers) unknownNumbers.push(`${it.id}·${m} ${s.unknownNumbers}개`);
      if (it.set === 'report' && RUN && out?.content) reviews.push({id: it.id, model: m, content: out.content});
      out = null; // 모델 출력 원문은 표에 남기지 않는다
    }
    if (stop) break sending;
  }

  // 리포트 블라인드 비교본: 모델 이름 대신 A·B·C. 짝은 key.json에만(사람이 다 읽은 뒤에 연다).
  if (reviews.length) {
    const dir = path.join(PRIVATE, 'report-review'); fs.mkdirSync(dir, {recursive: true});
    const key = {};
    for (const id of [...new Set(reviews.map(r => r.id))]) {
      const rs = reviews.filter(r => r.id === id).sort(() => Math.random() - .5);
      rs.forEach((r, i) => { const letter = 'ABCDEFG'[i]; key[`${id}-${letter}`] = r.model; fs.writeFileSync(path.join(dir, `${id}-${letter}.md`), r.content); });
    }
    fs.writeFileSync(path.join(dir, 'key.json'), JSON.stringify(key, null, 2));
  }

  const {table, total} = summarize(rows, MODELS);
  const retiring = MODELS.filter(m => models.RETIRES[m]).map(m => `${m}(${models.RETIRES[m]} 종료)`);
  const head = [
    `# AI 품질 시험대 ${RUN ? '결과' : 'dry-run'} (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC)`,
    '',
    `- 모드: ${RUN ? '실제 호출 · 승인: ' + APPROVED : 'dry-run (API 호출 0회, 응답은 정답을 넣은 가짜, 시간 없음, 비용은 추정 토큰)'}`,
    `- 세트: ${SET_NAMES.map(n => `${SETS[n].label} ${items.filter(it => it.set === n).length}`).join(' · ')}${SET_NAMES.includes('handwriting') ? `(필기 phase ≤ ${PHASE})` : ''} · 모델 ${MODELS.join(', ')}`,
    `- 요청 수: ${rows.length} / 계획 ${planned} (상한 ${MAX_CALLS}) · 실제 API 호출 ${calls}회${PROBE ? ' · 확인 1회(--probe)' : ''}`,
    ...(stop ? [`- **중간에 멈춤: ${stop}** — 표는 멈추기 전까지만`] : []),
    ...Object.entries(rejected).map(([m, why]) => `- **${m}: OpenAI가 요청을 거절(${why}) → 이 모델 나머지는 보내지 않음.** 운영 코드 그대로는 이 모델을 쓸 수 없다는 뜻`),
    `- 보낸 reasoning_effort: ${Object.entries(effortSeen).map(([m, s]) => `${m} ${[...s].join('/')}`).join(' · ') || '—'}${Object.keys(EFFORT).length ? ' **(--effort로 운영과 다르게 보낸 모델 있음: ' + Object.keys(EFFORT).join(', ') + ')**' : ' (운영 함수가 고른 값 그대로)'}`,
    ...(retiring.length ? [`- 종료 예정 모델 포함: ${retiring.join(', ')}`] : []),
    ...(hw.length ? [`- 사진: ${hw.length - missing.length}/${hw.length} 있음${missing.length ? ' (없음: ' + missing.join(', ') + ')' : ''} · 줄이기 도구(jimp-compact, 긴 변 ${LONGEST}px): ${(() => { try { require.resolve('jimp-compact'); return '있음'; } catch { return '없음 — 실제 실행 전 확인'; } })()}`] : []),
    `- 요청 모양: ${shapeIssues.size ? [...shapeIssues].join(' · ') : '맞음'}`,
    ...(unknownNumbers.length ? [`- 리포트에 데이터에 없는 숫자(사람이 확인): ${unknownNumbers.join(' · ')}`] : []),
    ...(reviews.length ? ['- 리포트 블라인드 비교본: private/report-review/ (A·B·C, 짝은 key.json)'] : []),
    `- 비용 합계(정가 환산${RUN ? '' : ', 추정'}): $${(spentMicros / 1e6).toFixed(4)} · 예산 상한 $${BUDGET}`,
    `- 출력 토큰 최대(생각 토큰 포함${RUN ? '' : ', dry-run은 가정값'}): ${MODELS.map(mm => { const rs = rows.filter(r => r.model === mm && r.tokensOut); if (!rs.length) return `${mm} —`; const top = rs.reduce((a, b) => b.tokensOut > a.tokensOut ? b : a); return `${mm} ${top.tokensOut}/${top.maxTokens ?? '?'}(${top.maxTokens ? Math.round(top.tokensOut / top.maxTokens * 100) + '%' : '?'}, ${top.id})`; }).join(' · ')} · 한도에서 잘림 ${rows.filter(r => r.finish === 'length').length}건`,
    ...(rows.some(r => r.followUpChars !== null) ? [`- 영어 되묻는 질문 길이 최대(프롬프트 120자, 서버 검사 150자): ${MODELS.map(mm => { const ns = rows.filter(r => r.model === mm && r.followUpChars !== null).map(r => r.followUpChars); return `${mm} ${ns.length ? Math.max(...ns) + '자' : '—'}`; }).join(' · ')}`] : []),
    '', '',
  ];
  const failed = rows.filter(r => !r.pass);
  const failTable = failed.length ? '\n\n### 떨어진 건 (검사 이름만)\n| id | 모델 | 떨어진 검사 |\n|---|---|---|\n' + failed.map(r => `| ${r.id} | ${r.model} | ${r.fails.join(', ') || '—'} |`).join('\n') : '';
  const report = head.join('\n') + table + failTable + '\n';
  console.log(report);
  if (RUN) { fs.mkdirSync(RESULTS, {recursive: true}); fs.writeFileSync(path.join(RESULTS, `run-${Date.now()}.md`), report); }
  console.log(JSON.stringify({mode: RUN ? 'run' : 'dry-run', sets: SET_NAMES, requests: rows.length, apiCalls: calls, shapeIssues: [...shapeIssues], passAll: total.map(t => `${t.model} ${t.pass}/${t.n}`), usd: +(spentMicros / 1e6).toFixed(4)}));
  if (!RUN && (shapeIssues.size || total.some(t => t.pass !== t.n))) process.exitCode = 1; // dry-run은 정답을 넣으므로 모두 통과해야 한다
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
