#!/usr/bin/env node
// 11/14 Supabase 용량 초과 사고 정리 도구: diary-photos/<user>/routine-backups/ 의 오래된 루틴 백업만 지운다.
//
// - 기본은 미리보기(dry-run): 아무것도 지우지 않는다. 보존할 5개 · 삭제 후보 · 확보 용량을 보여 주고,
//   보존할 5개를 내려받아 JSON 구조를 확인하고, 계획을 plan.json에 남긴다.
// - 실제 삭제는 `--apply <plan.json> --yes` 로만 한다. 계획에 적힌 파일 중에서, 다시 조회했을 때도
//   "최신 5개"가 아닌 것만 공식 Storage API(remove)로 20개씩 지운다. 결과는 delete-log.jsonl에 남고,
//   다시 실행하면 이미 지운 파일은 건너뛴다(안전한 재시도).
// - 음성(study-audio)·사진·일기 백업·단어장 등 다른 경로는 이름 규칙상 절대 대상이 되지 않는다.
// - SQL DELETE는 쓰지 않는다(실제 파일이 남는 고아 객체가 생김).
//
// 키는 실행하는 사람이 자기 터미널 환경변수로만 넣는다. 이 파일·저장소·앱에는 키를 넣지 않는다.
//   $env:SUPABASE_SERVICE_ROLE_KEY = '<Dashboard > Project Settings > API Keys 의 service_role/secret 키>'
//   node scripts/routine-backup-cleanup.mjs                       # 미리보기 + 전체 용량 집계
//   node scripts/routine-backup-cleanup.mjs --apply <out>/plan.json --yes   # 승인 뒤 실제 삭제
//   node scripts/routine-backup-cleanup.mjs --totals-only          # 정리 뒤 다시 집계
import {createClient} from '@supabase/supabase-js';
import fs from 'node:fs';
import path from 'node:path';

const URL=process.env.SUPABASE_URL||'https://qlurqptsnvxvlbsvpjie.supabase.co';
const KEY=process.env.SUPABASE_SERVICE_ROLE_KEY;
const BUCKET='diary-photos',KEEP=5,PAGE=100,DELETE_BATCH=20;
const USER_DIR=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const BACKUP_NAME=/^(\d+)-[a-z0-9]+\.json$/;
const SAFE_PATH=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\/routine-backups\/\d+-[a-z0-9]+\.json$/i;

const args=process.argv.slice(2);
const flag=n=>args.includes(n),opt=n=>{const i=args.indexOf(n);return i>=0?args[i+1]:undefined};
if(!KEY){console.error('SUPABASE_SERVICE_ROLE_KEY 환경변수가 없어요. 자기 터미널에서만 넣어 주세요(저장소에 넣지 마세요).');process.exit(2);}
if(!/^(eyJ[\w-]+\.[\w-]+\.[\w-]+|sb_secret_\w+)$/.test(KEY)){console.error('키 모양이 service_role(eyJ…) 또는 secret(sb_secret_…)이 아니에요. 다시 복사해 주세요. 아무것도 하지 않았어요.');process.exit(2);}
const supabase=createClient(URL,KEY,{auth:{persistSession:false,autoRefreshToken:false}});
const bucket=()=>supabase.storage.from(BUCKET);
const stamp=new Date().toISOString().replace(/[:.]/g,'-');
const OUT=path.resolve(opt('--out')||`backup-cleanup-${stamp}`);
const gb=b=>`${(b/1024**3).toFixed(2)}GB`,mb=b=>`${(b/1024**2).toFixed(1)}MB`;
const sizeOf=f=>Number(f?.metadata?.size??0)||0;

/** 한 폴더를 끝까지 페이지로 읽는다(이름 오름차순: 새 업로드가 끝에 붙어 앞 페이지가 밀리지 않는다). */
async function listAll(prefix){
 const out=[];
 for(let offset=0;;offset+=PAGE){
  let res;
  for(let attempt=1;;attempt++){
   res=await bucket().list(prefix,{limit:PAGE,offset,sortBy:{column:'name',order:'asc'}});
   if(!res.error)break;
   if(attempt>=4)throw new Error(`목록 실패 ${prefix} offset ${offset}: ${res.error.message}`);
   await new Promise(r=>setTimeout(r,1000*attempt));
  }
  out.push(...(res.data??[]));
  if(!res.data||res.data.length<PAGE)break;
 }
 return out;
}
/** 폴더 전체를 재귀로 돌며 파일 수·크기를 센다(정리 전후 집계용). */
async function walk(prefix,acc){
 for(const f of await listAll(prefix)){
  const p=prefix?`${prefix}/${f.name}`:f.name;
  if(f.id===null||f.metadata==null)await walk(p,acc);
  else{const parts=p.split('/'),key=parts.length>2?parts[1]:'(user root)';const a=acc[key]??={files:0,bytes:0};a.files++;a.bytes+=sizeOf(f);}
 }
 return acc;
}
async function totals(users){
 const all={};
 for(const u of users){const acc=await walk(u,{});for(const [k,v] of Object.entries(acc)){const a=all[k]??={files:0,bytes:0};a.files+=v.files;a.bytes+=v.bytes;}}
 const sum=Object.values(all).reduce((s,v)=>({files:s.files+v.files,bytes:s.bytes+v.bytes}),{files:0,bytes:0});
 console.log('\n== 버킷 집계 (diary-photos, 사용자 폴더 하위 경로별) ==');
 for(const [k,v] of Object.entries(all).sort((a,b)=>b[1].bytes-a[1].bytes))console.log(`  ${k.padEnd(22)} ${String(v.files).padStart(6)}개  ${mb(v.bytes)}`);
 console.log(`  ${'합계'.padEnd(22)} ${String(sum.files).padStart(6)}개  ${gb(sum.bytes)}`);
 return {byPath:all,...sum};
}
async function userFolders(){
 const root=await listAll('');
 const users=root.filter(f=>(f.id===null||f.metadata==null)&&USER_DIR.test(f.name)).map(f=>f.name);
 const others=root.filter(f=>!users.includes(f.name)).map(f=>f.name);
 if(others.length)console.log(`(사용자 폴더가 아닌 최상위 항목 ${others.length}개는 건드리지 않아요: ${others.slice(0,5).join(', ')}${others.length>5?' …':''})`);
 return users;
}
async function backupsOf(uid){
 const files=(await listAll(`${uid}/routine-backups`)).filter(f=>f.id!==null&&BACKUP_NAME.test(f.name));
 return files.map(f=>({name:f.name,path:`${uid}/routine-backups/${f.name}`,uploadedAt:new Date(Number(BACKUP_NAME.exec(f.name)[1])).toISOString(),createdAt:f.created_at??null,bytes:sizeOf(f)}))
  .sort((a,b)=>Number(BACKUP_NAME.exec(b.name)[1])-Number(BACKUP_NAME.exec(a.name)[1]));
}
/** 앱의 복원 경로(openBackup)가 먼저 보는 것과 같은 껍데기를 확인한다. 깊은 확인은 jest 쪽 backupFileCheck가 한다. */
function checkBackupJson(text,uid){
 const b=JSON.parse(text);const problems=[];
 if(b.schema!=='routine.backup.v1')problems.push(`schema=${b.schema}`);
 if(b.userId!==uid)problems.push('userId 불일치');
 if(!Number.isFinite(Date.parse(b.createdAt)))problems.push('createdAt 없음');
 if(!b.data||typeof b.data!=='object')problems.push('data 없음');
 const d=b.data??{};
 return {ok:problems.length===0,problems,createdAt:b.createdAt,words:Array.isArray(d.words)?d.words.length:null,days:d.days?Object.keys(d.days).length:null,decks:Array.isArray(d.decks)?d.decks.length:null,keys:Object.keys(d).length};
}

async function dryRun(){
 fs.mkdirSync(OUT,{recursive:true});
 const users=await userFolders();
 console.log(`사용자 폴더 ${users.length}개`);
 const plan={createdAt:new Date().toISOString(),bucket:BUCKET,keep:KEEP,users:[]};
 for(const uid of users){
  const all=await backupsOf(uid);if(!all.length)continue;
  const keep=all.slice(0,KEEP),doomed=all.slice(KEEP);
  const freed=doomed.reduce((s,f)=>s+f.bytes,0),total=all.reduce((s,f)=>s+f.bytes,0);
  console.log(`\n== ${uid} 루틴 백업 ${all.length}개 · ${gb(total)} ==`);
  console.log('  보존(최신 5개, 앱 복원은 맨 위 1개를 씀):');
  const dir=path.join(OUT,'keep',uid);fs.mkdirSync(dir,{recursive:true});
  for(const f of keep){
   const {data,error}=await bucket().download(f.path);
   let check;
   if(error)check={ok:false,problems:[`내려받기 실패: ${error.message}`]};
   else{const text=await data.text();fs.writeFileSync(path.join(dir,f.name),text);try{check=checkBackupJson(text,uid)}catch(e){check={ok:false,problems:[`JSON 아님: ${e.message}`]}}}
   f.check=check;
   console.log(`   - ${f.name}  ${f.uploadedAt}  ${mb(f.bytes)}  ${check.ok?`OK (words ${check.words}, days ${check.days})`:`문제: ${check.problems.join(', ')}`}`);
  }
  console.log(`  삭제 후보 ${doomed.length}개 · 확보 ${gb(freed)}  (가장 오래된 것 ${doomed.at(-1)?.uploadedAt??'-'} ~ 가장 새 것 ${doomed[0]?.uploadedAt??'-'})`);
  plan.users.push({uid,total:all.length,totalBytes:total,keep,delete:doomed.map(({name,path:p,uploadedAt,bytes})=>({name,path:p,uploadedAt,bytes})),freedBytes:freed});
 }
 plan.totals=await totals(users);
 const freed=plan.users.reduce((s,u)=>s+u.freedBytes,0),count=plan.users.reduce((s,u)=>s+u.delete.length,0);
 plan.summary={deleteCount:count,freedBytes:freed,afterBytes:plan.totals.bytes-freed};
 fs.writeFileSync(path.join(OUT,'plan.json'),JSON.stringify(plan,null,1));
 fs.writeFileSync(path.join(OUT,'delete-candidates.csv'),'path,uploadedAt,bytes\n'+plan.users.flatMap(u=>u.delete.map(f=>`${f.path},${f.uploadedAt},${f.bytes}`)).join('\n')+'\n');
 console.log(`\n미리보기 끝(삭제 안 함). 삭제 후보 ${count}개 · 확보 ${gb(freed)} · 정리 뒤 예상 ${gb(plan.summary.afterBytes)}`);
 console.log(`계획: ${path.join(OUT,'plan.json')}`);
 const bad=plan.users.flatMap(u=>u.keep.filter(f=>!f.check?.ok));
 if(bad.length)console.log(`주의: 보존할 백업 중 ${bad.length}개가 확인에 실패했어요. 승인 전에 살펴봐야 해요.`);
}

async function apply(planPath){
 if(!flag('--yes')){console.error('실제 삭제는 --yes 가 있어야 해요(후보 목록 승인 뒤에만).');process.exit(2);}
 const plan=JSON.parse(fs.readFileSync(planPath,'utf8'));
 const outDir=path.dirname(path.resolve(planPath)),log=path.join(outDir,'delete-log.jsonl');
 const write=o=>fs.appendFileSync(log,JSON.stringify({at:new Date().toISOString(),...o})+'\n');
 let deleted=0,failed=0,skipped=0;
 for(const u of plan.users){
  if(!USER_DIR.test(u.uid))throw new Error(`이상한 사용자 폴더: ${u.uid}`);
  // 다시 조회: 그 사이 새 백업이 생겼어도 최신 5개는 무조건 남긴다. 이미 지운 파일은 건너뛴다.
  const fresh=await backupsOf(u.uid);
  const protectedNow=new Set(fresh.slice(0,KEEP).map(f=>f.path)),plannedKeep=new Set(u.keep.map(f=>f.path)),exists=new Set(fresh.map(f=>f.path));
  const targets=u.delete.map(f=>f.path).filter(p=>{
   if(!SAFE_PATH.test(p)||!p.startsWith(`${u.uid}/routine-backups/`)){write({path:p,result:'refused-path'});skipped++;return false}
   if(protectedNow.has(p)||plannedKeep.has(p)){write({path:p,result:'kept-newest'});skipped++;return false}
   if(!exists.has(p)){skipped++;return false}
   return true;
  });
  console.log(`${u.uid}: 지울 것 ${targets.length}개 (건너뜀 ${u.delete.length-targets.length}개, 남길 최신 ${protectedNow.size}개)`);
  for(let i=0;i<targets.length;i+=DELETE_BATCH){
   const batch=targets.slice(i,i+DELETE_BATCH);
   let res;
   for(let attempt=1;attempt<=3;attempt++){res=await bucket().remove(batch);if(!res.error)break;await new Promise(r=>setTimeout(r,1500*attempt));}
   if(res.error){failed+=batch.length;for(const p of batch)write({path:p,result:'failed',error:res.error.message});}
   else{const gone=new Set((res.data??[]).map(o=>o.name));for(const p of batch){const ok=gone.has(p);write({path:p,result:ok?'deleted':'not-returned'});ok?deleted++:failed++;}}
   process.stdout.write(`\r  ${Math.min(i+DELETE_BATCH,targets.length)}/${targets.length}`);
  }
  process.stdout.write('\n');
  const after=await backupsOf(u.uid);console.log(`  남은 루틴 백업 ${after.length}개 · 최신 ${after[0]?.name??'-'}`);
 }
 console.log(`삭제 ${deleted}개 · 실패 ${failed}개 · 건너뜀 ${skipped}개. 기록: ${log}`);
 if(failed)console.log('실패한 것은 같은 명령을 다시 실행하면 이어서 지워요.');
 await totals(plan.users.map(u=>u.uid));
}

const planArg=opt('--apply');
// --apply 뒤에 계획 파일이 없으면(명령이 줄바꿈으로 잘린 경우 등) 미리보기로 넘어가지 않고 멈춘다.
if(flag('--apply')&&(!planArg||planArg.startsWith('--')||!fs.existsSync(planArg))){console.error('--apply 뒤에 plan.json 경로가 없거나 파일이 없어요. 아무것도 하지 않았어요.');process.exit(2);}
if(planArg)await apply(planArg);
else if(flag('--totals-only'))await totals(await userFolders());
else await dryRun();
