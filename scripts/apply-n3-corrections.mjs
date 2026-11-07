// Checks a reviewed N3 text-fix list and keeps the audio indexes in step with it (S2-20).
// Usage: node scripts/apply-n3-corrections.mjs assets/decks/n3-text-fixes/s2-20.json
// - The deck file (assets/decks/n3-vocabulary.json) is not changed: the app lays the lists over every
//   copy of the deck field by field (src/lib/n3TextFixes.ts). Add a new list there after running this.
// - Every fix must name text the bundled deck has (after the earlier lists), and only text fields.
// - A Word or Sentence fix must read exactly the same, so the recording stays right; the audio indexes
//   (studyAudioAssets.ts, remoteStudyAudio.json) get the new text so the app keeps matching the recording.
import {readdirSync, readFileSync, writeFileSync} from 'node:fs';
import {basename, dirname, join, resolve} from 'node:path';

const listPath = resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('수정 목록 파일을 주세요.');
const TEXT = ['Word', 'Word_Meaning', 'Hint', 'Sentence', 'Sentence_Meaning', 'Grammar_Note'];
const read = path => { const text = readFileSync(path, 'utf8'); return {text: text.replace(/\r\n/g, '\n'), crlf: text.includes('\r\n')}; };
const write = (path, file, text) => writeFileSync(path, file.crlf ? text.replace(/\n/g, '\r\n') : text);
const deck = JSON.parse(read(resolve('assets/decks/n3-vocabulary.json')).text);
const notes = new Map(deck.notes.map(n => [n.ID, {...n}]));
// Earlier lists (by file name order) first.
const folder = dirname(listPath), earlier = readdirSync(folder).filter(f => f.endsWith('.json') && f < basename(listPath)).sort();
for (const file of earlier) for (const fix of JSON.parse(readFileSync(join(folder, file), 'utf8')).fixes) {
  const note = notes.get(fix.id); if (note && note[fix.field] === fix.from) note[fix.field] = fix.to;
}
const list = JSON.parse(readFileSync(listPath, 'utf8'));
const assetsPath = resolve('assets/decks/studyAudioAssets.ts'), remotePath = resolve('assets/decks/remoteStudyAudio.json');
const assetsFile = read(assetsPath); let assets = assetsFile.text;
const remote = JSON.parse(read(remotePath).text);
let checked = 0, indexed = 0;
for (const fix of list.fixes) {
  if (!TEXT.includes(fix.field)) throw new Error(`${fix.id}: ${fix.field} 칸은 고칠 수 없어요(읽기·음성).`);
  const note = notes.get(fix.id);
  if (!note) throw new Error(`없는 카드: ${fix.id}`);
  if (note[fix.field] !== fix.from) throw new Error(`${fix.id} ${fix.field}: "${fix.from}"가 아니라 "${note[fix.field]}"예요.`);
  note[fix.field] = fix.to; checked++;
  if (fix.field !== 'Word' && fix.field !== 'Sentence') continue;
  const rows = assets.split('\n'), line = rows.findIndex(l => l.startsWith(`${JSON.stringify(fix.id)}: {`));
  const old = `${fix.field}:${JSON.stringify(fix.from)}`, now = `${fix.field}:${JSON.stringify(fix.to)}`;
  if (line < 0) throw new Error(`${fix.id}: studyAudioAssets에 없어요.`);
  if (!rows[line].includes(now)) {
    if (rows[line].split(old).length !== 2) throw new Error(`${fix.id}: studyAudioAssets의 ${old}가 하나가 아니에요.`);
    rows[line] = rows[line].replace(old, now); assets = rows.join('\n'); indexed++;
  }
  if (remote[fix.id] && remote[fix.id][fix.field] === fix.from) { remote[fix.id][fix.field] = fix.to; indexed++; }
}
if (indexed) { write(assetsPath, assetsFile, assets); writeFileSync(remotePath, JSON.stringify(remote)); }
console.log(JSON.stringify({list: basename(listPath), checked, audioIndexUpdates: indexed}));
