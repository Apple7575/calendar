// Package Diana's sealed review material; never redraw a competing native UI.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..');
const source=process.argv[2],out=process.argv[3];
if(!source||!out)throw Error('Usage: node scripts/preview-shield-bl35.cjs <Diana-approved-folder> <review-output-folder>');
const digest=p=>crypto.createHash('sha256').update(fs.readFileSync(p)).digest('hex');
assert.equal(digest(path.join(source,'index.html')),'34b544a36a5b8954fefe6aca525dcb31b4699cd1018dfd644a19b43fe9b4033d');
assert.equal(digest(path.join(source,'logo-app-original.png')),digest(path.join(root,'assets/icon.png')));
const names=['index.html','CONTRACT-IAN.md','COLORS.json','SHA256SUMS.json','preview-result.json','logo-app-original.png','direct-light-390.png','direct-dark-390.png','legacy-notification-390.png','notification-denied-390.png','logo-missing-dark-390.png','large-dark-390.png'];
fs.mkdirSync(out,{recursive:true});
for(const name of names){fs.copyFileSync(path.join(source,name),path.join(out,name));assert.equal(digest(path.join(source,name)),digest(path.join(out,name)));}
fs.writeFileSync(path.join(out,'IAN-NATIVE-STATUS.md'),'# Canonical BL35 review material\n\nDiana HTML SHA256: 34b544a36a5b8954fefe6aca525dcb31b4699cd1018dfd644a19b43fe9b4033d.\nUse only the six *-390.png files listed in SHA256SUMS.json. Earlier four unnumbered PNGs in this output folder are superseded drafts and contain no native verification.\n\nNative configuration follows Diana copy/colors/logo fallback. Unknown or denied notification settings fail closed to the single close button. App-group/ledger writes, permission prompts and unlock/reward APIs are absent.\n\nThese are web illustrations, not iPhone screenshots. Native compile/signing/device acceptance remain pending.\n');
console.log('PASS sealed HTML/logo and 12 exact material copies; no browser/native/build execution');
