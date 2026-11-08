// #10 판정과 표. 순수 JS라 node(index.mjs)와 jest(테스트) 둘 다 쓴다.
// 멈춤(✋): 못 엶 · 기준 커밋보다 더 빠짐 · 저장된 값보다 분/잔액이 늘어남(PM 결정 가) · 다시 열면 달라짐 · 백업 왕복 다름
// 알림(⚠): 기준 커밋과 받은 분·잔액이 다름(설명이 필요할 수 있음)
'use strict';
function judge(row,base){
 const stop=[],note=[];
 if(!row.opens){stop.push(base&&!base.opens?'못 엶(기준도 못 엶)':'못 엶');return {stop,note};}
 if(base&&base.opens&&row.setAsideNew>base.setAsideNew)stop.push(`더 빠짐 ${base.setAsideNew}→${row.setAsideNew}`);
 if(row.minutes!==null&&row.rawMinutes!==null&&row.minutes>row.rawMinutes)stop.push(`분 늘어남 ${row.rawMinutes}→${row.minutes}`);
 if(row.balance!==null&&row.rawBalance!==null&&row.balance>row.rawBalance)stop.push(`잔액 늘어남 ${row.rawBalance}→${row.balance}`);
 if(!row.reopenSame)stop.push('다시 열면 달라짐');
 if(!row.backupSame)stop.push('백업 왕복 다름');
 if(base&&base.opens){
  if(row.minutes!==base.minutes)note.push(`분 ${base.minutes}→${row.minutes}`);
  if(row.balance!==base.balance)note.push(`잔액 ${base.balance}→${row.balance}`);
  if(row.setAsideNew<base.setAsideNew)note.push(`덜 빠짐 ${base.setAsideNew}→${row.setAsideNew}`);
 }
 return {stop,note};
}
const yes=v=>v?'예':'아니오';
const num=v=>v===null||v===undefined?'-':String(v);
function table(label,rows,baseRows){
 const base=new Map((baseRows||[]).map(r=>[r.name,r]));
 const lines=[`### ${label}`,'','| 기록 | 열림 | 새로 따로 둔 줄 | 받은 분 (저장값) | 잔액 (저장값) | 두 번 열기 같음 | 백업 왕복 같음 | 열기 ms | 판정 |','|---|---|---|---|---|---|---|---|---|'];
 let stops=0;
 for(const r of rows){
  const j=judge(r,base.get(r.name));stops+=j.stop.length?1:0;
  const kinds=Object.entries(r.setAsideKinds||{}).map(([k,n])=>`${k}×${n}`).join(', ');
  const verdict=j.stop.length?'✋ '+j.stop.join(' · '):j.note.length?'⚠ '+j.note.join(' · '):'통과';
  lines.push(`| ${r.name} | ${r.opens?yes(true):'아니오 ('+(r.error||'')+')'} | ${r.opens?r.setAsideNew+(kinds?` (${kinds})`:''):'-'} | ${num(r.minutes)} (${num(r.rawMinutes)}) | ${num(r.balance)} (${num(r.rawBalance)}) | ${r.opens?yes(r.reopenSame):'-'} | ${r.opens?yes(r.backupSame):'-'} | ${r.ms} | ${verdict} |`);
 }
 lines.push('',`멈춤 ${stops}개 / 기록 ${rows.length}개`);
 return {text:lines.join('\n'),stops};
}
module.exports={judge,table};
