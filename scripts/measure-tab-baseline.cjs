// Read committed app code only. Synthetic benchmark never opens a backup or starts the app.
const fs=require('node:fs'),path=require('node:path'),{execFileSync,spawnSync}=require('node:child_process');
const root=path.resolve(__dirname,'..');
const original=path.join(root,'src/features/routine/StudyHomeScreen.tsx');
const target=path.join(root,'.expo/bl134-baseline/StudyHomeScreen.tsx');
let source=execFileSync('git',['show','6eaf8152:src/features/routine/StudyHomeScreen.tsx'],{cwd:root,encoding:'utf8'});
source=source.replace(/from (['"])(\.{1,2}\/[^'"]+)\1/g,(_,quote,relative)=>`from ${quote}${path.resolve(path.dirname(original),relative).replaceAll('\\','/')}${quote}`);
fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,source);
const result=spawnSync(process.execPath,[path.join(root,'node_modules/jest/bin/jest.js'),'--runInBand','--watchman=false','--testTimeout=60000','src/__tests__/tabPerformance2400.test.ts'],{cwd:root,env:{...process.env,BL134_BASELINE:'1'},stdio:'inherit'});
process.exitCode=result.status??1;
