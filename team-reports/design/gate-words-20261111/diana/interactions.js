const words=window.GATE_WORDS;let i=0,revealed=false,state='word',dark=false,large=false;
const q=document.querySelector('#phone');
function esc(s){return s.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function render(){
 q.className='phone'+(dark?' dark':'')+(large?' large':'');const w=words[i];
 let content=`<header><h1>앱 열기 전 관문</h1><button class="close" onclick="setState('closed')">닫기</button></header>`;
 if(state==='closed'){q.innerHTML=content+'<p>관문을 닫았어요.</p>';return;}
 content+=`<p class="intro"><strong>지나면 제한 앱이 10분 열려요.</strong><br>쓴 만큼 남은 시간에서 빠져요.<br>채점·보상은 없어요.</p>`;
 if(state==='done'){q.innerHTML=content+`<article class="word"><h2>10분 열렸어요</h2><p>쓴 만큼 남은 시간에서 빠지고,<br>다 쓰면 다시 잠겨요.</p></article><div class="actions"><button class="primary" onclick="setState('closed')">돌아가기</button></div>`;return;}
 if(state==='empty'){q.innerHTML=content+`<div class="notice">아직 본 단어가 없어요.<br>두 손가락 10초로 지나갈 수 있어요.</div><div class="hold"><strong>10</strong>두 손가락을 여기에 대고 있어요.</div>`;return;}
 content+=`<div class="segments"><span>두 손가락 10초</span><span class="selected">단어 ${words.length}장 보기</span></div><div class="progress"><strong>${i+1} / ${words.length}장</strong><span class="muted">${revealed?'한국어 뜻 공개됨':'단어'}</span></div><div class="track"><div class="bar" style="width:${(i+1)/words.length*100}%"></div></div>`;
 if(state==='error')content+=`<div class="notice error" role="alert">통행권을 열지 못했어요.<br>다시 시도해 주세요.</div>`;
 content+=`<article class="word"><div class="kind">단어</div><div class="front">${esc(w.front)}</div>${revealed?`<div class="meaning"><div class="kind">한국어 뜻</div><p class="back">${esc(w.back||'등록된 한국어 뜻이 없어요.')}</p></div>`:'<p class="hidden-copy">한국어 뜻을 가렸어요</p>'}</article><div class="actions">${revealed?'<div class="revealed-state">한국어 뜻을 보고 있어요</div>':'<button class="reveal" onclick="reveal()">한국어 뜻 보기</button>'}<button class="primary" ${state==='busy'?'disabled':''} onclick="next()">${state==='busy'?'통행권 여는 중…':state==='error'?'다시 시도 · 10분 열기':i===words.length-1?'다 봤어요 · 10분 열기':'다음 단어'}</button></div>`;
 q.innerHTML=content;
}
function reveal(){revealed=true;render();document.querySelector('#status').textContent='한국어 뜻을 공개했어요.';}
function next(){if(i===words.length-1){state='done';render();return;}i++;revealed=false;render();document.querySelector('#status').textContent=`${i+1}번째, 전체10장, ${words[i].front}, 한국어 뜻 숨김`;}
function setState(s){state=s;i=['last','busy','error'].includes(s)?9:0;revealed=s==='meaning';if(['last','meaning','front'].includes(s))state='word';render();}
function toggleTheme(){dark=!dark;render();}function toggleLarge(){large=!large;render();}render();
