const fs=require('node:fs');
const path=require('node:path');
// Haruka JSON contract: id/title/titleKo/level/words/sentences. No audio generation.
function convert(script){
 if(!script||!/^ep\d+$/.test(script.id)||!script.titleKo||!Array.isArray(script.sentences)||!script.sentences.length)throw Error('episode header/sentences invalid');
 const seen=new Set();
 for(const s of script.sentences){if(!s||!['string','number'].includes(typeof s.id)||seen.has(String(s.id))||typeof s.ja!=='string'||!s.ja.trim())throw Error('sentence invalid/duplicate');seen.add(String(s.id));
  if(s.audio!==undefined&&(typeof s.audio!=='string'||!new RegExp(`^${script.id}/[a-zA-Z0-9_-]+$`).test(s.audio)))throw Error('audio key invalid');
  for(const field of ['reading','ko'])if(s[field]!==undefined&&typeof s[field]!=='string')throw Error('sentence text invalid');
 }
 if(!Array.isArray(script.words))throw Error('words required');
 for(const w of script.words)if(!w||['word','reading','meaning'].some(k=>typeof w[k]!=='string'||!w[k].trim())||(w.firstSentence!==undefined&&!seen.has(String(w.firstSentence))))throw Error('word invalid');
 return {pending:true,id:script.id,title:script.titleKo,subtitle:[script.title,script.level].filter(Boolean).join(' · '),words:script.words,sentences:script.sentences,...(Number.isFinite(script.durationSeconds)&&script.durationSeconds>0?{durationSeconds:script.durationSeconds}:{})};
}
if(require.main===module){
 const [input,output]=process.argv.slice(2);if(!input||!output)throw Error('usage: node scripts/import-radio-episodes.cjs <Haruka JSON folder> <output JSON>');
 const scripts=fs.readdirSync(input).filter(f=>/^ep\d+\.json$/.test(f)).sort().map(f=>convert(JSON.parse(fs.readFileSync(path.join(input,f),'utf8').replace(/^\uFEFF/,''))));
 const ids=scripts.map(s=>s.id);if(new Set(ids).size!==ids.length||ids.includes('ep01'))throw Error('duplicate/bundled ep01: import ep02+ only');
 fs.writeFileSync(output,JSON.stringify(scripts,null,2)+'\n');process.stdout.write(`Imported ${scripts.length} episodes\n`);
}
module.exports={convert};
