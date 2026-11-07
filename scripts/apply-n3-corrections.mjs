// Applies reviewed text corrections to the bundled N3 deck without touching any recording (S2-20).
// Usage: node scripts/apply-n3-corrections.mjs scripts/n3-corrections-s2-20.json
// - Each fix names the old text; the script stops if a card no longer has it (already applied fixes are skipped).
// - A Word or Sentence fix must read exactly the same (the recording stays right). The audio indexes
//   (studyAudioAssets.ts, remoteStudyAudio.json) get the same text, so the app keeps matching the recordings.
// - The deck revision changes so installed copies take the new text (see src/lib/n3Deck.ts).
import {createHash} from 'node:crypto';
import {readFileSync, writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const list = JSON.parse(readFileSync(resolve(process.argv[2] ?? 'scripts/n3-corrections-s2-20.json'), 'utf8'));
const deckPath = resolve('assets/decks/n3-vocabulary.json'), assetsPath = resolve('assets/decks/studyAudioAssets.ts'), remotePath = resolve('assets/decks/remoteStudyAudio.json');
const read = path => { const text = readFileSync(path, 'utf8'); return {text: text.replace(/\r\n/g, '\n'), crlf: text.includes('\r\n')}; };
const write = (path, file, text) => writeFileSync(path, file.crlf ? text.replace(/\n/g, '\r\n') : text);

const deckFile = read(deckPath), deck = JSON.parse(deckFile.text);
const assetsFile = read(assetsPath);
let assets = assetsFile.text;
const remote = JSON.parse(read(remotePath).text);
const AUDIO_KEYS = {Word: 'Word', Sentence: 'Sentence'};
const READING = {Word: 'Word_Reading', Sentence: 'Sentence_Reading'};
const quote = s => JSON.stringify(s);
let applied = 0, skipped = 0;
for (const fix of list.fixes) {
  const note = deck.notes.find(n => n.ID === fix.id);
  if (!note) throw new Error(`없는 카드: ${fix.id}`);
  if (note[fix.field] === fix.to) { skipped++; continue; }
  if (note[fix.field] !== fix.from) throw new Error(`${fix.id} ${fix.field}: "${fix.from}"가 아니라 "${note[fix.field]}"예요.`);
  note[fix.field] = fix.to;
  if (AUDIO_KEYS[fix.field]) {
    // The reading (what the recording says) must not change.
    if (!note[READING[fix.field]]) throw new Error(`${fix.id}: 읽기가 없어요.`);
    const line = assets.split('\n').findIndex(l => l.startsWith(`${quote(fix.id)}: {`));
    if (line < 0) throw new Error(`${fix.id}: studyAudioAssets에 없어요.`);
    const rows = assets.split('\n'), old = `${AUDIO_KEYS[fix.field]}:${quote(fix.from)}`;
    if (rows[line].split(old).length !== 2) throw new Error(`${fix.id}: studyAudioAssets의 ${old}가 하나가 아니에요.`);
    rows[line] = rows[line].replace(old, `${AUDIO_KEYS[fix.field]}:${quote(fix.to)}`);
    assets = rows.join('\n');
    if (remote[fix.id]) {
      if (remote[fix.id][fix.field] !== fix.from) throw new Error(`${fix.id}: remoteStudyAudio의 ${fix.field}가 달라요.`);
      remote[fix.id][fix.field] = fix.to;
    }
  }
  applied++;
}
if (applied) {
  deck.revision = `20261107_n3_fix_${createHash('sha256').update(JSON.stringify(deck.notes)).digest('hex').slice(0, 12)}`;
  write(deckPath, deckFile, JSON.stringify(deck, null, 2));
  write(assetsPath, assetsFile, assets);
  writeFileSync(remotePath, JSON.stringify(remote));
}
console.log(JSON.stringify({applied, skipped, revision: deck.revision}));
