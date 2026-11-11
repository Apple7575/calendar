// Presentation-data checks only; no audio, network, or application execution.
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const here=path.dirname(fileURLToPath(import.meta.url));
const meeting='C:/Users/SSAFY/Desktop/routine-portfolio/planning-meeting';
const repo='C:/Users/SSAFY/orca/projects/routine/calendar';
const required=['id','title','problem','userFlow','existingEvidence','novelty','scope','firstDeliverable','effort','native','cost','risks','priority'];
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const read=file=>{
 const bytes=fs.readFileSync(file),text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
 assert(!text.includes('\ufffd')&&!text.includes('???'),file+': encoding');
 return {bytes,text};
};
const ideas=JSON.parse(read(path.join(here,'ideas.json')).text);
assert.equal(ideas.length,10);
assert.deepEqual(ideas.map(i=>i.id),Array.from({length:10},(_,i)=>'F'+(41+i)));
assert.equal(new Set(ideas.map(i=>i.title)).size,10);
const currentReferences=new Set();
for(const idea of ideas){
 assert.deepEqual(Object.keys(idea).sort(),[...required].sort(),idea.id+': fields');
 for(const field of required){assert.equal(typeof idea[field],'string');assert(idea[field].trim(),idea.id+': '+field);}
 assert(!/[가-힣]/u.test(JSON.stringify(idea)),idea.id+': Japanese draft required');
 assert(/^P[123]:/.test(idea.priority));
 assert(idea.risks.includes('代表確認'));
 assert(idea.firstDeliverable.includes('案'));
 assert(idea.existingEvidence.includes('src/'));
 assert(idea.existingEvidence.includes('round'));
 for(const match of idea.existingEvidence.matchAll(/src\/[A-Za-z0-9_/.]+\.(?:tsx|ts)\b/g)){
  assert(fs.existsSync(path.join(repo,match[0])),match[0]);currentReferences.add(match[0]);
 }
}
const sandbox={window:{}};
vm.runInNewContext(read(path.join(here,'deck.js')).text,sandbox,{timeout:1000});
const deck=sandbox.window.DECK;
for(const key of ['title','presenter','voice'])assert.equal(typeof deck[key],'string');
assert.equal(deck.slides.length,11);
for(const [index,slide] of deck.slides.entries()){
 for(const field of ['kicker','title','script'])assert(slide[field]&&typeof slide[field]==='string');
 assert(Array.isArray(slide.bullets)&&slide.bullets.length>=1);
 assert(!Object.hasOwn(slide,'idea'),'F numbers must not become past idea IDs');
 assert(!/[가-힣]/u.test(JSON.stringify(slide)));
 if(index){assert(slide.kicker.startsWith(ideas[index-1].id+' '));assert.equal(slide.title,ideas[index-1].title);}
}
function scan(directory){
 return fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>entry.isDirectory()?scan(path.join(directory,entry.name)):entry.name==='deck.js'?[path.join(directory,entry.name)]:[]);
}
const oldFiles=scan(meeting).filter(file=>!path.relative(meeting,file).startsWith('round6'+path.sep));
const old=[];
for(const file of oldFiles){
 const {bytes,text}=read(file);
 const titles=[...text.matchAll(/\btitle\s*:\s*(['"])(.*?)\1/g)].map(m=>m[2]);
 for(const idea of ideas)assert(!titles.includes(idea.title),'same title in past presentation: '+idea.title);
 old.push({file:path.relative(meeting,file).replaceAll('\\','/'),sha256:hash(bytes),titles});
}
const sourceHashes=Object.fromEntries(['ideas.json','deck.js','capability.md'].map(name=>[name,hash(read(path.join(here,name)).bytes)]));
const output={date:'2026-11-11',owner:'haruka',base:'6eaf8152bfcd9c0da2dc96e084761953bed197c2',status:'proposal-only / review-ready',ideas:10,ids:ideas.map(i=>i.id),slides:11,requiredFields:required,japaneseDraft:true,utf8Checked:true,standaloneDeckEvaluated:true,sourceHashes,currentCodeReferences:[...currentReferences],pastDecksScanned:old.length,pastTitleCollisions:0,semanticReview:'Manual comparison documented in capability.md and each existingEvidence/novelty; exact-title check alone does not prove novelty.',crossTeamRound6Review:'Pending integrator review; other teams were not modified or awaited.',audioGenerated:false,additionalApiCalls:false,appImplemented:false,nativeIphoneVerified:false,pastDeckInventory:old};
fs.writeFileSync(path.join(here,'validation.json'),JSON.stringify(output,null,2)+'\n','utf8');
console.log(JSON.stringify({ideas:10,ids:output.ids,slides:11,fields:required.length,utf8:true,pastDecks:old.length,titleCollisions:0,codeReferences:currentReferences.size}));
console.log('PASS: presentation contract, Japanese fields, IDs, existing references, and old-title comparison.');
