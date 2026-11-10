// BL-122(#12): 아침마다 조건 맞는 "새" 공고만 표로 받기. 앱 밖 로컬 스크립트.
// 공개 채용 보드(Greenhouse·Ashby)를 GET 으로 읽기만 한다. 가입·로그인·키·개인정보 없음.
//   npm run jobs:digest                 → <홈>/job-digest/digest-날짜.md 를 쓰고 표를 출력
//   npm run jobs:digest -- --dry-run    → 읽고 보여 주기만(본 목록·파일을 바꾸지 않음)
//   --out 폴더 · --config 파일 · --fixture 폴더(회사토큰.json 을 네트워크 대신 읽음, 시험용)
import {createRequire} from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const require=createRequire(import.meta.url);
const core=require('./core.cjs');
const here=path.dirname(fileURLToPath(import.meta.url));

const URLS={
 greenhouse:(t)=>`https://boards-api.greenhouse.io/v1/boards/${t}/jobs?content=true`,
 ashby:(t)=>`https://api.ashbyhq.com/posting-api/job-board/${t}?includeCompensation=true`,
};
const arg=(n,d)=>{const i=process.argv.indexOf(`--${n}`);return i>=0?process.argv[i+1]:d;};
const dry=process.argv.includes('--dry-run');
const cfg=JSON.parse(fs.readFileSync(arg('config',path.join(here,'config.json')),'utf8'));
const out=arg('out',path.join(os.homedir(),'job-digest'));
const fixture=arg('fixture',null);
const seenFile=path.join(out,'seen.json');

async function load(s){
 if(fixture)return JSON.parse(fs.readFileSync(path.join(fixture,`${s.token}.json`),'utf8'));
 const res=await fetch(URLS[s.kind](s.token),{headers:{accept:'application/json'},signal:AbortSignal.timeout(20000)});
 if(!res.ok)throw new Error(`HTTP ${res.status}`);
 return res.json();
}
let seen=[];
try{seen=JSON.parse(fs.readFileSync(seenFile,'utf8')).seen||[];}catch{/* 첫 실행 */}
const jobs=[],failed=[];
for(const s of cfg.sources){
 try{jobs.push(...core.NORMALIZE[s.kind](s,await load(s)));}
 catch(e){failed.push(`${s.name}(${e.message})`);}
}
const picked=core.pickNew(jobs,cfg,seen);
const date=new Date().toISOString().slice(0,10);
const md=core.digestMarkdown(date,picked,cfg,failed);
console.log(md);
if(!dry){
 fs.mkdirSync(out,{recursive:true});
 fs.writeFileSync(path.join(out,`digest-${date}.md`),md);
 const shown=picked.fresh.slice(0,cfg.maxRows||40).map(j=>j.key);
 fs.writeFileSync(seenFile,JSON.stringify({seen:[...new Set([...seen,...shown])]},null,1));
 console.log(`저장: ${path.join(out,`digest-${date}.md`)}`);
}
if(failed.length===cfg.sources.length)process.exitCode=2;
