// Package existing browser captures for offline human review. Does not change app assets.
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const out='C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/review/ethan-loading-accent/screen-followup';
const result=JSON.parse(fs.readFileSync(path.join(out,'web-result.json'),'utf8'));
if(result.status!=='PASS')throw new Error('Only successful browser captures may be packaged');
for(const [file,expected] of Object.entries(result.sourceSha256)){
 if(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')!==expected)throw new Error(`Stale screen capture: ${file}`);
}
const labels={goals:'목표 · 학습색 1포인트',week:'주간 점검 · 기록색 1포인트','week-saving':'실제 update Promise 대기 주입','week-error':'저장 실패 주입 후 안내 정리','week-submit':'기존 녹색 Action 저장 대기'};
const figures=result.screenshots.map(item=>{
 const match=item.file.match(/^(light|dark)-390-(.+)\.png$/);
 return `<figure><figcaption>${match[1]} · ${labels[match[2]]}</figcaption><img width="390" height="844" alt="${match[1]} ${labels[match[2]]}" src="data:image/png;base64,${fs.readFileSync(path.join(out,item.file)).toString('base64')}"><small>${item.file}<br>SHA256 ${item.sha256}</small></figure>`;
}).join('');
fs.writeFileSync(path.join(out,'index.html'),`<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Ethan 실제 화면 후속 검수</title><style>body{font:16px/1.6 system-ui;background:#eee;color:#222;margin:24px}main{display:flex;flex-wrap:wrap;gap:24px}figure{margin:0;max-width:390px}img{display:block;max-width:100%;height:auto;border:1px solid #888}figcaption{font-weight:bold;margin:8px 0}small{display:block;overflow-wrap:anywhere}p{max-width:1000px}</style><h1>목표·주간 점검 실제 화면 · 검수 요청</h1><p>390×844 React Native 웹 실제 컴포넌트예요. 메모리 예시 데이터만 사용했고 저장 대기는 명시적으로 완료/실패시키는 Promise로 주입했어요. 실제 계정·디스크·클라우드·보상·기기 기능은 실행하지 않았어요. GoalHome의 동기 계산에는 새 loader가 없고, WeekCheck의 실제 await 경로에만 표시해요.</p><p>브라우저 동작검사 PASS / 외부 요청0 / JS 오류0. June 1차 → Diana 최종 및 iPhone13Pro·VoiceOver·큰글자 검수는 대기예요. 아래 이미지를 앱 품질 최종 통과로 보지 않아요. 모든 이미지는 Base64 내장이라 오프라인으로 볼 수 있어요.</p><main>${figures}</main></html>`);
console.log(JSON.stringify({gallery:path.join(out,'index.html'),images:result.screenshots.length}));
