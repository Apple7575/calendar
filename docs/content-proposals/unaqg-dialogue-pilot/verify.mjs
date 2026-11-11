// Script and document checks only. Never imports an audio library or calls a network service.
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const here=path.dirname(fileURLToPath(import.meta.url));
const calendar='C:/Users/SSAFY/orca/projects/routine/calendar';
const episodes='C:/Users/SSAFY/orca/projects/routine/team-reports/assets/japanese-radio';
const reference=path.join(calendar,'assets/radio/n2-programs.json');
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=file=>new TextDecoder('utf-8',{fatal:true}).decode(fs.readFileSync(file));
const walk=directory=>fs.readdirSync(directory,{withFileTypes:true}).flatMap(e=>e.isDirectory()?walk(path.join(directory,e.name)):[path.join(directory,e.name)]);
const preservePath=path.join(here,'preservation.json');
if(process.argv.includes('--capture')){
 assert(!fs.existsSync(preservePath),'Do not replace the preservation baseline');
 const radio=walk(path.join(calendar,'assets/radio')).filter(f=>/\.(?:mp3|m4a|json|ts)$/i.test(f));
 const explicit=['package.json','app.json','src/lib/longRadio.ts','src/lib/longRadioPlayer.ts','src/lib/tts.ts','src/lib/focusNoise.ts','src/screens/DiaryListenScreen.tsx','src/features/routine/LongRadioScreen.tsx','src/lib/japaneseQuiz.ts','src/features/routine/JapaneseQuizScreen.tsx','src/__tests__/longRadio.test.ts','src/__tests__/japaneseQuiz.test.ts','src/__tests__/longRadioScreen.test.ts'].map(p=>path.join(calendar,p));
 for(let i=2;i<=6;i++)explicit.push(path.join(episodes,`ep0${i}.json`));
 const files=[...new Set([...radio,...explicit])].sort().map(file=>({file:file.replaceAll('\\','/'),sha256:hash(fs.readFileSync(file))}));
 fs.writeFileSync(preservePath,JSON.stringify({date:'2026-11-11',calendarHeadAtCapture:execFileSync('git',['rev-parse','HEAD'],{cwd:calendar,encoding:'utf8'}).trim(),note:'Read-only hash inventory of existing radio content, ep02-06 and inspected code/WIP. This does not open user backups.',files},null,2)+'\n','utf8');
 console.log('Captured preservation baseline:',files.length,'files');
}
const preserved=JSON.parse(read(preservePath));
for(const entry of preserved.files)assert.equal(hash(fs.readFileSync(entry.file)),entry.sha256,'Existing file changed: '+entry.file);
const data=JSON.parse(read(path.join(here,'pilot-programs.json')));
const existing=JSON.parse(read(reference));
assert.deepEqual(Object.keys(data).sort(),Object.keys(existing).sort());
assert.equal(data.version,existing.version);
assert.equal(data.programs.length,1);
const p=data.programs[0];
for(const key of ['id','title','subtitle','level','words','sentences'])assert(key in p);
assert.equal(p.level,'N2');
assert(!existing.programs.some(e=>e.id===p.id));
assert.equal(p.sentences.length,12);
assert.equal(p.speakers.length,2);
assert(p.speakers.every(s=>s.age>=18));
const speakers=new Set(p.speakers.map(s=>s.id));
const emotions=new Set(['apologetic','relieved','concerned','vulnerable','reassuring','touched','playful','amused','surprised','affectionate','shy','warm']);
for(const [index,s] of p.sentences.entries()){
 assert.equal(s.id,index+1);
 assert(s.ja&&s.reading&&s.ko&&s.direction_ja);
 assert(!/[一-鿿가-힣]/u.test(s.reading));
 assert(/[가-힣]/u.test(s.ko));
 assert(!/[가-힣]/u.test(s.ja));
 assert(speakers.has(s.speaker)&&emotions.has(s.emotion));
 assert.equal(s.speaker,index%2?'aoi':'yu');
 assert(Number.isInteger(s.pauseAfterMs)&&s.pauseAfterMs>=0&&s.pauseAfterMs<=1500);
 assert(!('audio' in s));
 assert(!/[\[\]]/.test(s.ja),'Provider tags must not be mixed into spoken text');
}
const surfaces=['待たせ','つもり','心配','わけじゃない','寂し','大したことじゃない','ふり','反則','かっこつかない','貸して','頼れる','準備不足','うちに','隣'];
assert.equal(p.words.length,surfaces.length);
const words=new Set();
for(const [index,w] of p.words.entries()){
 assert.deepEqual(Object.keys(w).sort(),Object.keys(existing.programs[0].words[0]).sort());
 assert(w.word&&w.reading&&/[가-힣]/u.test(w.meaning));
 assert(!words.has(w.word));words.add(w.word);
 assert.equal(p.sentences.find(s=>s.ja.includes(surfaces[index]))?.id,w.firstSentence,w.word+': first sentence');
}
assert(!('durationSeconds' in p));
const kana=p.sentences.reduce((n,s)=>n+(s.reading.match(/[\u3040-\u30ff]/gu)||[]).length,0);
const pauses=p.sentences.reduce((n,s)=>n+s.pauseAfterMs,0);
const providerTags={3:'[curious]',7:'[laughs]',8:'[laughs]',9:'[laughs]'};
const drafts=p.sentences.map(s=>({turnId:s.id,speaker:s.speaker,editorialEmotion:s.emotion,providerTagCandidate:providerTags[s.id]||null,textCandidate:(providerTags[s.id]?providerTags[s.id]+' ':'')+s.ja,voiceSelection:'not_selected'}));
const characters=drafts.reduce((n,s)=>n+[...s.textCandidate].length,0);
assert(characters<=2000,'Dialogue draft exceeds the official per-request guidance');
const plan={request:'UNAQG',status:'proposal_only_not_executed',audioGenerated:false,audioArtifacts:[],nativeIphoneVerified:false,execute:false,modelCandidates:['eleven_v4','eleven_v3'],modelSelectionNote:'Public overview recommends v4; API reference default is v3. Confirm model/voice access after authorization; do not rely on defaults.',languageCandidate:'ja',speakerVoices:'Two distinct licensed stock voices; no voice selected or queried; no cloning.',candidateTurns:drafts,tagNote:'Only a few documented examples are suggested. These do not guarantee the desired emotion; editorial tags are not API parameters. Do not send tags to OS TTS.',spokenCharacters:p.sentences.reduce((n,s)=>n+[...s.ja].length,0),candidateCharactersIncludingTags:characters,maxAttemptsProposed:2,publicTtsReferenceUsdPer1000Characters:0.08,illustrativeTwoAttemptUsageUsd:+(characters*2/1000*0.08).toFixed(4),pricingNote:'Reference arithmetic, not a quote for this dialogue endpoint/account. Subscription minimum, included allowance, taxes, and tag metering not verified.',budgetProposalUsdBeforeTax:7,budgetProposalNote:'Approval proposal only: normal monthly reference 6 plus usage contingency 1; do not assume both are charged. No automatic overage or renewal authorization.',estimatedDurationSeconds:+(kana/300*60+pauses/1000).toFixed(1),durationNote:'Estimate only at 300 kana/minute plus editorial pauses. No audio or measured duration exists.',futureOutput:'After separate authorization and review, turn-aligned MP3s plus audio manifest; a single mixed dialogue file does not supply turn boundaries.',permissionsStillNeeded:['Authorization to produce or speak any audio','Provider/model/voice/license approval if using a cloud service','Explicit spending cap and retry count for paid production','Separate app integration and iPhone acceptance scope'],sources:['https://elevenlabs.io/docs/overview/capabilities/text-to-dialogue','https://elevenlabs.io/docs/api-reference/text-to-dialogue/convert','https://elevenlabs.io/pricing/api','https://elevenlabs.io/docs/overview/administration/billing']};
fs.writeFileSync(path.join(here,'production-plan.json'),JSON.stringify(plan,null,2)+'\n','utf8');
const script=['# #UNAQG：帰り道、小さな仲直り','', '**台本のみ・実際の音声なし / 대본만 준비했으며 실제 음성은 없어요.**','', '悠（ゆう・29歳）と葵（あおい・28歳）。架空の成人の恋人です。',''];
for(const s of p.sentences){const speaker=p.speakers.find(p=>p.id===s.speaker);script.push(`## ${s.id}. ${speaker.name} / ${speaker.name_ko} · ${s.emotion}`,'',s.ja,'',`読み: ${s.reading}`,'',`한국어: ${s.ko}`,'',`演技メモ（読まない）: ${s.direction_ja}`,'');}
script.push('## 語彙','',...p.words.map(w=>`- ${w.word}（${w.reading}）: ${w.meaning} / 初出 ${w.firstSentence}`),'');
fs.writeFileSync(path.join(here,'script.md'),script.join('\n'),'utf8');
assert(!walk(here).some(f=>/\.(?:mp3|m4a|wav|aac|ogg)$/i.test(f)),'Audio must not be created');
const result={request:'UNAQG',status:'script-and-research-ready / no-audio',programs:1,turns:12,speakers:2,words:14,translations:12,fullReadings:12,emotions:12,n2EnvelopeCompatible:true,speakerEmotionAreEditorialExtensions:true,allAudioKeysAbsent:true,audioGenerated:false,nativeIphoneVerified:false,kanaCharacters:kana,spokenCharacters:plan.spokenCharacters,candidateCharactersIncludingTags:characters,estimatedDurationSeconds:plan.estimatedDurationSeconds,existingFilesPreserved:preserved.files.length,referenceFile:reference,referenceSha256:hash(fs.readFileSync(reference)),pilotSha256:hash(fs.readFileSync(path.join(here,'pilot-programs.json')))};
fs.writeFileSync(path.join(here,'validation.json'),JSON.stringify(result,null,2)+'\n','utf8');
console.log(JSON.stringify(result));
console.log('PASS: 1 pilot, 12 translated turns, 2 adults, 14 vocabulary items, speaker/emotion tags, no audio, preserved existing files.');
