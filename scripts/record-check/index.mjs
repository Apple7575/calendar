#!/usr/bin/env node
// 아이디어 #10 "새 빌드 기록 안전 검사 한 번에" (Ada, by sophie)
// 쓰는 법(앱 폴더에서):
//   node scripts/record-check/index.mjs                 지금 폴더의 코드로 가짜 기록 7개를 열어 표를 낸다
//   node scripts/record-check/index.mjs develop HEAD    커밋마다 같은 기록을 열어 비교한다(첫 커밋이 기준)
//   --file 이름=경로   기록이나 백업 파일을 더한다. 실제 백업은 팀장 허락 뒤에만, 읽기 전용으로, 검사 뒤 바로 지운다.
//   --out 결과.md      표를 파일로도 남긴다
// 커밋은 임시 폴더에 따로 꺼내(git worktree, detached) node_modules를 연결해 돌리고, 끝나면 지운다. push·merge·빌드 없음.
// 결과에는 숫자만 남고 기록 원문은 남지 않는다. 멈춤(✋)이 하나라도 있으면 종료 코드 1.
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const {table}=require('./report.cjs');
const here=path.dirname(fileURLToPath(import.meta.url)),root=path.resolve(here,'../..');

const args=process.argv.slice(2),commits=[],files=[];let out=null;
for(let i=0;i<args.length;i++){
 if(args[i]==='--file')files.push(args[++i]);
 else if(args[i]==='--out')out=args[++i];
 else commits.push(args[i]);
}
if(!commits.length)commits.push('.');
const bad=commits.find(c=>c!=='.'&&!/^[0-9a-zA-Z._/~-]+$/.test(c));
if(bad){console.error(`커밋 이름에 쓸 수 없는 글자가 있어요: ${bad}`);process.exit(2);}

const run=(cmd,cwd,env={})=>spawnSync(cmd,{cwd,shell:true,encoding:'utf8',env:{...process.env,...env},maxBuffer:64*1024*1024});
const git=(a)=>{const r=run(`git ${a}`,root);if(r.status!==0)throw new Error(`git ${a}: ${r.stderr.trim()}`);return r.stdout.trim();};
const jest=(cwd,file,env)=>run(`npx jest --ci --silent --runInBand --testMatch "**/scripts/record-check/${file}" --testPathIgnorePatterns "/node_modules/"`,cwd,env);
let keepTmp=false;
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'record-check-'));

try{check:{
 // 1) 가짜 기록 묶음(지금 폴더 코드로 한 번)
 const input=path.join(tmp,'in.json');
 const made=jest(root,'make.test.ts',{RECORD_CHECK_MAKE:input});
 // exit()은 finally를 건너뛰어 임시 폴더가 남는다 → 종료 코드만 정하고 빠져나가 정리를 거친다(Kai 낮음).
 if(!fs.existsSync(input)){console.error('가짜 기록을 만들지 못했어요.\n'+(made.stdout+made.stderr).split('\n').slice(-20).join('\n'));process.exitCode=2;break check;}
 const set=JSON.parse(fs.readFileSync(input,'utf8'));
 for(const f of files){
  const at=f.indexOf('=');if(at<1)throw new Error(`--file 이름=경로 형식이에요: ${f}`);
  set.records[f.slice(0,at)]=JSON.parse(fs.readFileSync(f.slice(at+1),'utf8'));
 }
 if(files.length)console.log(`(파일 ${files.length}개 더함. 실제 백업이면 검사 뒤 바로 지워 주세요.)`);
 fs.writeFileSync(input,JSON.stringify(set));

 // 2) 커밋마다 열기
 const results=[];
 for(const c of commits){
  const label=c==='.'?'지금 폴더':`${c} (${git(`rev-parse --short ${c}`)})`;
  let dir=root,made=false;
  if(c!=='.'){
   dir=path.join(tmp,'wt-'+results.length);
   git(`worktree add --detach "${dir}" ${git(`rev-parse ${c}`)}`);made=true;
   fs.symlinkSync(fs.realpathSync(path.join(root,'node_modules')),path.join(dir,'node_modules'),'junction');
   fs.mkdirSync(path.join(dir,'scripts/record-check'),{recursive:true});
   for(const f of ['core.ts','run.test.ts'])fs.copyFileSync(path.join(here,f),path.join(dir,'scripts/record-check',f));
  }
  const output=path.join(tmp,`out-${results.length}.json`);
  try{
   const r=jest(dir,'run.test.ts',{RECORD_CHECK_IN:input,RECORD_CHECK_OUT:output});
   if(fs.existsSync(output))results.push({label,rows:JSON.parse(fs.readFileSync(output,'utf8'))});
   else results.push({label,fail:(r.stdout+r.stderr).split('\n').filter(l=>/●|Cannot find|error/i.test(l)).slice(0,6).join('\n')||'jest가 결과를 남기지 않았어요'});
  }finally{
   if(made){
    const link=path.join(dir,'node_modules');
    try{fs.rmdirSync(link);}catch{try{fs.unlinkSync(link);}catch{}}
    if(fs.existsSync(link)){keepTmp=true;throw new Error(`node_modules 연결을 지우지 못했어요(폴더를 지우지 않고 멈춰요): ${link}`);}
    git(`worktree remove --force "${dir}"`);
   }
  }
 }
 git('worktree prune');

 // 3) 표
 const base=results.find(r=>r.rows)?.rows;let stops=0;const parts=[`## 기록 안전 검사 (${new Date().toISOString()}, 기록 ${Object.keys(set.records).length}개)`,''];
 for(const r of results){
  if(r.fail){parts.push(`### ${r.label}`,'','✋ 검사 못 함: '+r.fail,'');stops++;continue;}
  const t=table(r.label,r.rows,r.rows===base?null:base);stops+=t.stops;parts.push(t.text,'');
 }
 const text=parts.join('\n');
 console.log(text);
 if(out)fs.writeFileSync(out,text);
 process.exitCode=stops?1:0;
}}finally{
 if(keepTmp)console.error(`임시 폴더를 지우지 않고 남겨 뒀어요(node_modules 연결을 먼저 끊어 주세요): ${tmp}`);
 else fs.rmSync(tmp,{recursive:true,force:true});
}
