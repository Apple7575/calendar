// 실제 Edge Function(index.ts)을 Node에서 그대로 돌리는 도구. 시험대(run.cjs)와 jest(aiModels.test.ts)가 같이 쓴다.
// check-handwriting-edge.cjs와 같은 방법: typescript로 읽어 vm에서 돌리고, 로그인·집계·DB만 가짜로 둔다.
'use strict';
const fs = require('fs'), path = require('path'), vm = require('vm'), ts = require('typescript');
const ROOT = path.resolve(__dirname, '..', '..');

function loadTs(file, context = {}) {
  const source = fs.readFileSync(path.join(ROOT, file), 'utf8');
  const js = ts.transpileModule(source, {compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022}}).outputText;
  const ctx = {exports: {}, console, Request, Response, AbortSignal, JSON, Math, Number, Promise, setTimeout, clearTimeout, ...context};
  vm.runInNewContext(js, ctx, {filename: file});
  return ctx;
}
const usage = loadTs('supabase/functions/_shared/aiUsage.ts').exports;   // PRICES, readUsage, costMicros
const models = loadTs('supabase/functions/_shared/models.ts').exports;   // MODEL_ENV, effortFor, RETIRES
const speakingFeedback = loadTs('supabase/functions/_shared/speakingFeedback.ts').exports;   // BL-44: feedbackSchema, languageStyle, validFeedback
const speakingQuestions = loadTs('supabase/functions/_shared/speakingQuestions.ts').exports;   // 11/15 mode 'questions'
const speakingSpeech = loadTs('supabase/functions/_shared/speakingSpeech.ts', {btoa}).exports;   // 11/16 mode 'speak'
const speakingGuides = loadTs('supabase/functions/_shared/speakingGuides.ts').exports;   // 11/16 답 가이드·질문 범위
const speakingRuby = loadTs('supabase/functions/_shared/speakingRuby.ts').exports;   // 11/16 일본어 요미가나
const speakingVideo = loadTs('supabase/functions/_shared/speakingVideo.ts').exports;   // 11/19 자막 없는 유튜브 → Gemini 노트
const speakingDigest = loadTs('supabase/functions/_shared/speakingDigest.ts').exports;   // 11/20 링크 AI 정리: digest 모드
const creatorScript = loadTs('supabase/functions/_shared/creatorScript.ts').exports;   // 11/19 유튜버 연습: transcript·script 모드
const koRadio = loadTs('supabase/functions/_shared/koRadio.ts').exports;   // 11/20 한국어 라디오: ko_episode·ko_news·ko_link
const enLinkRadio = loadTs('supabase/functions/_shared/enLinkRadio.ts').exports;   // 11/20 영어 링크 라디오: radio_script·radio_ko·radio_tts의 lang:'en'

// 가짜 Supabase: 로그인은 늘 'bench', DB는 비어 있음(ai-report 캐시 없음), 저장은 아무것도 안 함.
const fakeDb = () => { const q = {select: () => q, eq: () => q, maybeSingle: async () => ({data: null, error: null}), upsert: async () => ({error: null})}; return q; };
const fakeSupabase = {createClient: () => ({auth: {getUser: async () => ({data: {user: {id: 'bench'}}, error: null})}, from: fakeDb})};

/** 함수 하나를 불러온다. env(): 함수가 읽는 환경값. call(url, options): OpenAI fetch 자리. onRecord(model, body): meter.record 자리. onAdd(in, out, micros): meter.add 자리. */
function loadFunction(name, {env, call, onRecord = () => {}, onAdd = () => {}, onMeter = () => null}) {
  let handler;
  loadTs(`supabase/functions/${name}/index.ts`, {
    btoa,
    Deno: {env: {get: k => env()[k]}, serve: h => { handler = h; }},
    fetch: (url, options) => call(url, options),
    require: id => {
      if (id.startsWith('npm:@supabase/supabase-js')) return fakeSupabase;
      if (id === '../_shared/aiUsageClient.ts') return {meterFor: async (user, fn, opts) => ({blocked: onMeter(fn, opts) || null, record: async (model, body) => onRecord(model, body), add: async (i, o, m) => onAdd(i, o, m)})};
      if (id === '../_shared/models.ts') return models;
      if (id === '../_shared/speakingFeedback.ts') return speakingFeedback;
      if (id === '../_shared/speakingQuestions.ts') return speakingQuestions;
      if (id === '../_shared/speakingSpeech.ts') return speakingSpeech;
      if (id === '../_shared/speakingGuides.ts') return speakingGuides;
      if (id === '../_shared/speakingRuby.ts') return speakingRuby;
      if (id === '../_shared/speakingVideo.ts') return speakingVideo;
      if (id === '../_shared/speakingDigest.ts') return speakingDigest;
      if (id === '../_shared/creatorScript.ts') return creatorScript;
      if (id === '../_shared/koRadio.ts') return koRadio;
      if (id === '../_shared/enLinkRadio.ts') return enLinkRadio;
      throw Error('모르는 import: ' + id);
    },
  });
  if (!handler) throw Error(name + ': Deno.serve를 찾지 못함');
  return handler;
}
const post = body => new Request('https://bench.invalid', {method: 'POST', headers: {Authorization: 'Bearer bench', 'Content-Type': 'application/json'}, body: JSON.stringify(body)});

module.exports = {ROOT, loadTs, usage, models, koRadio, enLinkRadio, loadFunction, post};
