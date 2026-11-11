// Local content checks only. No network, audio generation, or app imports.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';

const here = path.dirname(fileURLToPath(import.meta.url));
const directory = path.resolve(process.argv[2] || here);
const reference = 'C:/Users/SSAFY/orca/projects/routine/team-reports/assets/japanese-radio/ep01.json';
const checkerPath = 'C:/Users/SSAFY/Desktop/routine-portfolio/ops/tools/easy-japanese.mjs';
const {loadKnown, checkText} = await import(pathToFileURL(checkerPath));
const known = loadKnown();
const template = JSON.parse(fs.readFileSync(reference, 'utf8'));
const keys = object => Object.keys(object).sort();
const compact = value => value.replace(/\s/g, '');
const kana = value => (value.match(/[\u3040-\u30ff]/g) || []).length;
const qa = path.join(here, 'qa');
fs.mkdirSync(qa, {recursive:true});
const rows = [];
const cliEvidence = [];
const topics = new Set();
const contents = new Set();

for (let index = 2; index <= 6; index++) {
  const id = `ep0${index}`;
  const file = path.join(directory, `${id}.json`);
  const bytes = fs.readFileSync(file);
  const episode = JSON.parse(bytes.toString('utf8'));
  assert.deepEqual(keys(episode), keys(template), `${id}: top-level schema`);
  assert.equal(episode.id, id);
  assert.equal(episode.target_minutes, 5);
  assert.equal(episode.level, template.level);
  assert(!topics.has(episode.topic), `${id}: duplicate topic`);
  topics.add(episode.topic);
  assert.equal(episode.sentences.length, 50);
  assert(episode.words.length >= 100, `${id}: vocabulary missing`);
  const forms = [];
  const duplicateWords = new Set();
  for (const word of episode.words) {
    assert.deepEqual(keys(word), keys(template.words[0]), `${id}: word schema`);
    assert(word.word && word.reading && word.meaning);
    assert(!/[一-鿿가-힣]/u.test(word.reading), `${id}: word reading is not kana`);
    assert(/[가-힣]/u.test(word.meaning), `${id}: Korean meaning missing`);
    const key = `${word.word}/${word.reading}`;
    assert(!duplicateWords.has(key), `${id}: duplicate ${key}`);
    duplicateWords.add(key);
    assert(word.forms.length && new Set(word.forms).size === word.forms.length);
    assert(Number.isInteger(word.firstSentence) && word.firstSentence >= 1 && word.firstSentence <= 50);
    for (const form of word.forms) {
      assert(form && !/\s/u.test(form), `${id}: form has whitespace`);
      assert(episode.sentences.some(s => compact(s.ja).includes(form)), `${id}: unused ${form}`);
      forms.push({form, word});
    }
    assert(word.forms.some(f => compact(episode.sentences[word.firstSentence - 1].ja).includes(f)), `${id}: wrong first sentence ${key}`);
  }
  forms.sort((a,b) => b.form.length - a.form.length);
  // Longest lexical match prevents 本 from matching inside 日本語.
  const first = new Map();
  for (const [offset,sentence] of episode.sentences.entries()) {
    assert.deepEqual(keys(sentence), keys(template.sentences[0]), `${id}: sentence schema`);
    assert.equal(sentence.id, offset + 1);
    assert(sentence.ja && sentence.reading && sentence.ko);
    assert(!/[一-鿿가-힣0-9]/u.test(sentence.reading), `${id}/${sentence.id}: reading is not kana`);
    assert(/[가-힣]/u.test(sentence.ko));
    assert(!/[가-힣]/u.test(sentence.ja));
    assert(!/[\ufffd]/u.test(JSON.stringify(sentence)), `${id}: encoding`);
    assert(!contents.has(sentence.ja) || offset < 2 || offset >= 48, `${id}: repeated body sentence`);
    contents.add(sentence.ja);
    assert.equal(checkText(sentence.ja,known).needsWork, 0, `${id}/${sentence.id}: reading needed`);
    const text = compact(sentence.ja);
    for (let cursor = 0; cursor < text.length;) {
      const match = forms.find(f => text.startsWith(f.form,cursor));
      if (match) {
        if (!first.has(match.word)) first.set(match.word, sentence.id);
        cursor += match.form.length;
      } else cursor++;
    }
  }
  for (const word of episode.words) {
    assert.equal(first.get(word), word.firstSentence, `${id}: first lexical occurrence of ${word.word}`);
  }
  assert.equal(checkText(episode.title + '。' + episode.topic,known).needsWork,0, `${id}: metadata reading`);
  // Run the requested CLI on Japanese-only lines so mixed Korean cannot hide a warning.
  const textFile = path.join(os.tmpdir(), `haruka-radio-${id}-ja.txt`);
  // Prefix a short title with kana so the checker's kana>=5 language filter cannot skip it.
  fs.writeFileSync(textFile, ['日本語ラジオ、'+episode.title,episode.topic,...episode.sentences.map(s => s.ja)].join('\n')+'\n','utf8');
  const cli = spawnSync(process.execPath,[checkerPath,'--file',textFile],{encoding:'utf8'});
  assert.equal(cli.status,0,cli.stderr);
  const counts = [...cli.stdout.matchAll(/읽기 필요 (\d+)/gu)].map(m => Number(m[1]));
  assert.equal(counts.length,52, `${id}: CLI skipped a Japanese line`);
  assert(counts.every(n => n === 0), `${id}: CLI reading needed`);
  cliEvidence.push(`=== ${id} ===\n${cli.stdout}`);
  const readingKana = episode.sentences.reduce((sum,s) => sum + kana(s.reading),0);
  const estimatedMinutes = +(readingKana / 300 + 49 * 1.5 / 60).toFixed(2);
  assert(estimatedMinutes >= 4.5 && estimatedMinutes <= 6, `${id}: duration estimate out of range`);
  const row = {id,sentences:50,words:episode.words.length,readingKana,readingNeeded:0,cliCheckedLines:counts.length,estimatedMinutes,sha256:createHash('sha256').update(bytes).digest('hex')};
  rows.push(row);
  console.log(JSON.stringify(row));
}
fs.writeFileSync(path.join(qa,'easy-japanese.txt'),cliEvidence.join('\n'),'utf8');
fs.writeFileSync(path.join(qa,'validation.json'),JSON.stringify({reference,checkerPath,readingCheckScope:'title, topic, every Japanese sentence; Korean cannot suppress checking',timingAssumption:'300 kana/minute plus 1.5 seconds between sentences; estimate only',audioGenerated:false,nativeIphoneVerified:false,episodes:rows},null,2)+'\n','utf8');
console.log('PASS: five episodes; 250 sentences; all schema, vocabulary, first-occurrence, reading, and duration checks.');
