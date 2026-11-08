// BL-38 AI 품질 시험대. 모델을 바꾸기 전에 같은 시험 세트로 정확도·걸린 시간·비용을 한 장으로 비교한다.
//
//   node scripts/ai-bench/run.cjs                 dry-run(기본): API를 부르지 않는다. 세트·요청 모양·점수 계산·예상 비용만 확인
//   node scripts/ai-bench/run.cjs --phase 1       필기 1차 10장 + 말하기 20개만
//   node scripts/ai-bench/run.cjs --models gpt-5-mini,gpt-5.4-mini-2026-03-17
//   node scripts/ai-bench/run.cjs --run --approved "<대표님 승인 메모>"   실제 호출. OPENAI_API_KEY 환경변수 필요
//
// 서버 코드는 바꾸지 않는다: 실제 Edge Function(index.ts)을 check-handwriting-edge.cjs처럼 typescript로 읽어 그대로 돌리고,
// 로그인·집계(meter)만 가짜로 둔다. 그래서 프롬프트·스키마·검사가 운영과 한 글자도 다르지 않다. 모델은 운영과 같은 방법
// (SPEAKING_MODEL·HANDWRITING_MODEL 환경값)으로 바꾼다. 비용은 운영 집계와 같은 _shared/aiUsage.ts(PRICES·costMicros)로 센다.
// 남기는 것: 숫자만(통과·CER·시간·비용). 모델이 읽은 글·피드백 원문은 파일에 쓰지 않는다. 키는 출력하지 않는다.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), ts = require('typescript');
const {scoreHandwriting, scoreSpeaking, summarize} = require('./score.cjs');

const ROOT = path.resolve(__dirname, '..', '..');
const HERE = __dirname;
const PRIVATE = path.join(HERE, 'private');          // 사진. .gitignore. 시험 뒤 지운다
const RESULTS = path.join(HERE, 'results');          // 숫자 표만
const MAX_CALLS = 80;                                // 40건 × 모델 2개
const BUDGET_USD = 0.50;                             // 정가 환산 누적이 이 값을 넘으면 멈춘다(제안값)
const DEFAULT_MODELS = ['gpt-5-mini', 'gpt-5.4-mini-2026-03-17'];
const LONGEST = 2200;                                // 앱(src/lib/handwritingPhoto.ts)과 같은 긴 변 상한

const arg = name => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1]; };
const RUN = process.argv.includes('--run');
const APPROVED = arg('--approved');
const PHASE = Number(arg('--phase') || 2);
const MODELS = (arg('--models') || DEFAULT_MODELS.join(',')).split(',').map(s => s.trim()).filter(Boolean);
// 모델별 reasoning_effort 바꾸기(Kai 리뷰 1). 함수는 'minimal'을 보내는데 gpt-5.4-mini는 그 값을 받지 않는다(Kai, 모델 페이지).
// 기본값 'low'는 운영 concept-lab이 같은 모델에 이미 보내는 값이다(handler.ts, 확인). --effort 모델=값,모델=값 으로 바꾸고, --effort none 이면 바꾸지 않는다.
const DEFAULT_EFFORT = {'gpt-5.4-mini-2026-03-17': 'low'};
const EFFORT = (() => {
  const raw = arg('--effort');
  if (raw === 'none') return {};
  const map = {...DEFAULT_EFFORT, ...Object.fromEntries((raw || '').split(',').filter(Boolean).map(p => p.split('=').map(s => s.trim())))};
  return Object.fromEntries(Object.entries(map).filter(([m]) => MODELS.includes(m)));
})();
const PROBE = process.argv.includes('--probe');          // 모델마다 짧은 1건만(말하기 sp-01). 사진 필요 없음
const BUDGET = Math.min(Number(arg('--budget') || BUDGET_USD), BUDGET_USD); // 낮추기만 된다
const FAKE_REJECT = RUN ? null : arg('--fake-reject');   // dry-run 전용: 이 모델은 400으로 거절된 척(멈춤 확인용)
const IMAGE_TOKENS = 2940; // 사진 1장 입력 토큰 추정. gpt-5.4-mini high, 2,200px ≈ 2,500패치 × 1.2(Kai, vision 문서). gpt-5-mini는 확인 못 함 → 같은 값

function loadTs(file, context) {
  const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  const ctx = {exports: {}, console, Request, Response, AbortSignal, JSON, Math, Number, Promise, setTimeout, clearTimeout, ...context};
  vm.runInNewContext(js, ctx, {filename: file});
  return ctx;
}
const usage = loadTs('supabase/functions/_shared/aiUsage.ts', {}).exports; // PRICES, readUsage, costMicros

// 실제 함수 하나를 불러온다. env: 함수가 읽는 환경값. call: OpenAI로 가는 fetch를 대신하는 함수. onRecord: meter.record 자리.
function loadFunction(name, {env, call, onRecord}) {
  let handler;
  loadTs(`supabase/functions/${name}/index.ts`, {
    Deno: {env: {get: k => env()[k]}, serve: h => { handler = h; }},
    fetch: (url, options) => call(url, options),
    require: id => {
      if (id.startsWith('npm:@supabase/supabase-js')) return {createClient: () => ({auth: {getUser: async () => ({data: {user: {id: 'bench'}}, error: null})}})};
      if (id === '../_shared/aiUsageClient.ts') return {meterFor: async () => ({blocked: null, record: async (model, body) => onRecord(model, body), add: async () => {}})};
      throw Error('모르는 import: ' + id);
    },
  });
  if (!handler) throw Error(name + ': Deno.serve를 찾지 못함');
  return handler;
}
const post = body => new Request('https://bench.invalid', {method: 'POST', headers: {Authorization: 'Bearer bench', 'Content-Type': 'application/json'}, body: JSON.stringify(body)});

function readSet(file, phase) {
  const set = JSON.parse(fs.readFileSync(path.join(HERE, file), 'utf8'));
  return set.items.filter(it => !it.phase || it.phase <= phase);
}
function validateSets(hw, sp) {
  const errors = [];
  const ids = new Set();
  for (const it of [...hw, ...sp]) { if (ids.has(it.id)) errors.push('id 중복 ' + it.id); ids.add(it.id); }
  for (const it of hw) {
    if (!['readable', 'retake'].includes(it.expect.quality)) errors.push(it.id + ' quality');
    if (it.expect.quality === 'retake' && it.expect.lines.length) errors.push(it.id + ' retake인데 정답 줄이 있음');
    if (!Array.isArray(it.expect.lines) || it.expect.lines.some(l => typeof l !== 'string' || !l.trim())) errors.push(it.id + ' lines');
  }
  for (const it of sp) {
    if (typeof it.expect.relevant !== 'boolean' || typeof it.expect.repetitive !== 'boolean') errors.push(it.id + ' 라벨');
    if (!it.question || it.question.length > 300 || !it.answer || it.answer.length > 3010) errors.push(it.id + ' 길이(서버 MAX와 같게)');
    if (!['ko-KR', 'ja-JP'].includes(it.lang)) errors.push(it.id + ' lang');
  }
  return errors;
}

async function photoBase64(id) {
  const file = path.join(PRIVATE, id + '.jpg');
  if (!fs.existsSync(file)) return null;
  const Jimp = require('jimp-compact');
  const img = await Jimp.read(file);                 // EXIF 방향은 jimp가 바로 세운다
  const {width, height} = img.bitmap;
  if (Math.max(width, height) > LONGEST) img.resize(width >= height ? LONGEST : Jimp.AUTO, width >= height ? Jimp.AUTO : LONGEST);
  return (await img.quality(80).getBufferAsync(Jimp.MIME_JPEG)).toString('base64');
}

// dry-run 가짜 응답: 정답 그대로. 토큰은 추정(글자 수 ÷ 2, 사진 1장 약 1,500 토큰).
const fakeOut = it => it.set === 'handwriting'
  ? {lines: it.expect.lines, languages: it.expect.langsRequired || [], quality: it.expect.quality, message: '확인'}
  : {good: '질문에 맞게 말했어요.', missed: '이유를 하나 더 말하면 좋아요.', followUp: '그때 어떻게 했나요?', relevant: it.expect.relevant, repetitive: it.expect.repetitive};

async function main() {
  const hw = readSet('handwriting-set.json', PHASE).map(it => ({...it, set: 'handwriting'}));
  const sp = readSet('speaking-set.json', 2).map(it => ({...it, set: 'speaking'}));
  const errors = validateSets(hw, sp);
  if (errors.length) throw Error('세트 오류: ' + errors.join(', '));
  const unknown = MODELS.filter(m => !usage.PRICES[m]);
  if (unknown.length) console.warn('가격표(_shared/aiUsage.ts)에 없는 모델: ' + unknown.join(', ') + ' → 가장 비싼 값으로 셉니다');

  // 순서: ① 모델마다 짧은 확인 1건(sp-01)을 먼저 보낸다 → 거절된 모델은 나머지를 보내지 않는다(Paul ①). ② 나머지 말하기 → 필기(비싼 것 나중).
  const probe = sp.slice(0, 1), rest = PROBE ? [] : [...sp.slice(1), ...hw];
  const planned = (probe.length + rest.length) * MODELS.length;
  const photos = {};
  for (const it of PROBE ? [] : hw) photos[it.id] = await photoBase64(it.id); // dry-run에서도 줄이기까지 해 본다(API 없음)
  const missing = PROBE ? [] : hw.filter(it => !photos[it.id]).map(it => it.id);

  if (RUN) {
    if (!APPROVED) throw Error('--approved "<대표님 승인 메모>" 없이 실제 호출하지 않아요.');
    if (!process.env.OPENAI_API_KEY) throw Error('OPENAI_API_KEY가 없어요. 요청을 보내지 않았어요.');
    if (missing.length) throw Error('사진이 없어요: ' + missing.join(', ') + ' (private/<id>.jpg)');
    if (planned > MAX_CALLS) throw Error(`호출 ${planned}회는 상한 ${MAX_CALLS}회를 넘어요.`);
  }

  let model = MODELS[0], current = null, calls = 0, sent = 0, spentMicros = 0, lastMicros = 0, lastMs = null, requestOk = true, stop = null, upstream = null;
  const rejected = {}; // 모델 → OpenAI가 요청을 거절한 이유. 그 모델의 나머지 건은 보내지 않는다(Kai 리뷰 1)
  const env = () => ({OPENAI_API_KEY: RUN ? process.env.OPENAI_API_KEY : 'dry-run-not-a-key', SUPABASE_URL: 'https://bench.invalid', SUPABASE_ANON_KEY: 'bench', SPEAKING_MODEL: model, HANDWRITING_MODEL: model});
  const call = async (url, options) => {
    let body = JSON.parse(options.body);
    // 요청 모양 확인: 운영과 같은 모델 바꾸기·저장 안 함·엄격 스키마
    if (url !== 'https://api.openai.com/v1/chat/completions' || body.model !== model || body.store !== false || body.response_format?.json_schema?.strict !== true) requestOk = false;
    if (EFFORT[model]) { body = {...body, reasoning_effort: EFFORT[model]}; options = {...options, body: JSON.stringify(body)}; } // 운영과 다름: 표에 적는다
    // 다음 1건의 최악 비용(입력 추정 + 최대 출력 토큰 전부)을 더해도 예산 안일 때만 보낸다(Kai 리뷰 4: 마지막 1건 넘침 막기)
    const estIn = Math.ceil(JSON.stringify(body.messages).length / 2) + (current.set === 'handwriting' ? IMAGE_TOKENS : 0);
    const worst = usage.costMicros(model, estIn, body.max_completion_tokens || 0);
    // 함수가 예외를 502로 바꿔 버리므로, 멈춤은 stop 표시로 바깥 반복에 알린다
    if (sent >= MAX_CALLS) { stop = `호출 상한 ${MAX_CALLS}회`; throw Error(stop); }
    if ((spentMicros + worst) / 1e6 > BUDGET) { stop = `예산 $${BUDGET}(다음 1건 최악 $${(worst / 1e6).toFixed(3)}를 더하면 넘음)`; throw Error(stop); }
    sent++;
    if (!RUN) {
      lastMs = null; upstream = null;
      if (FAKE_REJECT === model) { upstream = 'HTTP 400 reasoning_effort (가짜)'; return Response.json({error: {code: 'unsupported_value', param: 'reasoning_effort'}}, {status: 400}); }
      const tokensOut = current.set === 'handwriting' ? 400 : 300;
      return Response.json({choices: [{finish_reason: 'stop', message: {content: JSON.stringify(fakeOut(current))}}], usage: {prompt_tokens: estIn, completion_tokens: tokensOut}});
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
  const onRecord = (m, body) => { const u = usage.readUsage(body); lastMicros = usage.costMicros(m, u.tokensIn, u.tokensOut); spentMicros += lastMicros; };
  const handlers = {
    handwriting: loadFunction('handwriting-study', {env, call, onRecord}),
    speaking: loadFunction('speaking-coach', {env, call, onRecord}),
  };

  const rows = [];
  sending: for (const group of [probe, rest]) for (const m of MODELS) {
    model = m;
    for (const it of group) {
      if (rejected[m]) break;
      current = it; lastMicros = 0; lastMs = null;
      const body = it.set === 'handwriting'
        ? {image: RUN ? photos[it.id] : 'A'.repeat(200)}
        : {mode: 'feedback', question: it.question, answer: it.answer, language: it.lang, ...(it.coach ? {coach: it.coach} : {})};
      let out = null, status = 0;
      const res = await handlers[it.set](post(body)); status = res.status; out = res.ok ? await res.json() : null;
      if (stop) break; // 이번 건은 보내지 않았으니 표에 넣지 않는다
      if (upstream) rejected[m] = upstream;
      const s = it.set === 'handwriting' ? scoreHandwriting(it, out) : scoreSpeaking(it, out);
      rows.push({set: it.set === 'handwriting' ? '필기' : '말하기', condition: it.set === 'handwriting' ? it.condition : it.tag, model: m, id: it.id, status, pass: s.pass, cer: s.cer, ms: lastMs, micros: lastMicros});
      out = null; // 모델 출력 원문은 남기지 않는다
    }
    if (stop) break sending;
  }

  const {table, total} = summarize(rows, MODELS);
  const head = [
    `# AI 품질 시험대 ${RUN ? '결과' : 'dry-run'} (${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC)`,
    '',
    `- 모드: ${RUN ? '실제 호출 · 승인: ' + APPROVED : 'dry-run (API 호출 0회, 응답은 정답을 넣은 가짜, 시간 없음, 비용은 추정 토큰)'}`,
    `- 세트: 필기 ${hw.length}장(phase ≤ ${PHASE}) · 말하기 ${sp.length}개 · 모델 ${MODELS.join(', ')}`,
    `- 요청 수: ${rows.length} / 계획 ${planned} (상한 ${MAX_CALLS}) · 실제 API 호출 ${calls}회${PROBE ? ' · 확인 1회(--probe)' : ''}`,
    ...(stop ? [`- **중간에 멈춤: ${stop}** — 표는 멈추기 전까지만`] : []),
    ...Object.entries(rejected).map(([m, why]) => `- **${m}: OpenAI가 요청을 거절(${why}) → 이 모델 나머지는 보내지 않음.** 운영 코드 그대로는 이 모델을 쓸 수 없다는 뜻`),
    ...Object.entries(EFFORT).map(([m, v]) => `- **${m}: reasoning_effort를 ${v}로 바꿔 보냄(운영과 다름).** 이 모델을 쓰려면 서버 함수도 고쳐야 함`),
    `- 사진: ${hw.length - missing.length}/${hw.length} 있음${missing.length ? ' (없음: ' + missing.join(', ') + ')' : ''}`,
    `- 요청 모양(모델 바꾸기·store:false·strict 스키마): ${requestOk ? '맞음' : '다름 — 확인 필요'}`,
    `- 비용 합계(정가 환산${RUN ? '' : ', 추정'}): $${(spentMicros / 1e6).toFixed(4)} · 예산 상한 $${BUDGET}`,
    `- 사진 줄이기 도구(jimp-compact, 긴 변 ${LONGEST}px): ${(() => { try { require.resolve('jimp-compact'); return '있음'; } catch { return '없음 — 실제 실행 전 확인'; } })()}`,
    '', '',
  ];
  const report = head.join('\n') + table + '\n';
  console.log(report);
  if (RUN) { fs.mkdirSync(RESULTS, {recursive: true}); fs.writeFileSync(path.join(RESULTS, `run-${Date.now()}.md`), report); }
  console.log(JSON.stringify({mode: RUN ? 'run' : 'dry-run', requests: rows.length, apiCalls: calls, requestShapeOk: requestOk, passAll: total.map(t => `${t.model} ${t.pass}/${t.n}`), usd: +(spentMicros / 1e6).toFixed(4)}));
  if (!RUN && (!requestOk || total.some(t => t.pass !== t.n))) process.exitCode = 1; // dry-run은 정답을 넣으므로 모두 통과해야 한다
}
main().catch(e => { console.error(e.message); process.exitCode = 1; });
