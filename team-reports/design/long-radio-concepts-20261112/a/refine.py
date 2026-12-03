from pathlib import Path

p = Path(__file__).with_name('index.html')
s = p.read_text(encoding='utf-8')
lines = s.splitlines()
for i, line in enumerate(lines):
    if line.startswith('function normalize('):
        lines[i] = "function normalize(d){return (d.programs||[]).map(e=>({id:e.id,title:e.title,subtitle:e.subtitle||'',description:e.description||'',playable:e.playable===true,duration:e.sourceDurationSeconds,sentences:(e.segments||[]).map(s=>({id:s.id,ja:s.ja,ko:s.ko,audio:s.audioSrc}))}));}"
    elif line.startswith('function init('):
        lines[i] = """function init(d){raw=d;episodes=normalize(d);$('epcount').textContent=episodes.length+'편';$('latest').disabled=!episodes.some(e=>e.playable);$('episodes').innerHTML=episodes.length?episodes.map((e,i)=>`<article class="episode"><div class="meta">N2 · EP ${e.id.replace('n2-','')} · ${e.playable?e.sentences.length+'구간 · 원본 메타 약 '+Math.round(e.duration/60)+'분':'메타데이터만'}</div><button class="titlelink" data-detail="${i}">${esc(e.title)}</button><p>${esc(e.subtitle)}</p><div class="epbottom"><button class="playpill" data-start="${i}" ${e.playable?'':'disabled'}>${icons.play} ${e.playable?'듣기':'음원 미제공'}</button><button class="detailbtn" data-detail="${i}">에피소드 상세 →</button></div></article>`).join(''):'<div class="empty">공유 N2 샘플을 아직 읽지 못했어요.<br>전달된 폴더 구조로 다시 열어 주세요.</div>';}"""
    elif line.startswith('function start('):
        lines[i] = line.replace("notify('? ??? ?????? ???. ?? ??? ??? ???.')", "notify('이 회차는 메타데이터만 있어요. 샘플 회차로 돌아가 주세요.')")
    elif line.startswith('function detail('):
        lines[i] = """function detail(i){selected=i;const e=episodes[i];if(!e)return;$('detailtitle').textContent=e.title;$('detailmeta').textContent=`N2 · EP ${e.id.replace('n2-','')}`;$('detaildesc').textContent=e.subtitle;$('detailplay').disabled=!e.playable;$('detailtranscript').textContent=e.playable?'대본과 함께 듣기':'샘플 회차로 돌아가기';$('detailinfo').textContent=e.playable?`기존 자작 N2 · ${e.sentences.length}구간 · 원본 메타데이터 ${e.duration}초. 구간별 재생 위치는 별도로 보여요.`:'음원·대본이 제공되지 않은 회차예요. 다른 회차의 음성을 대신 재생하지 않아요.';$('detail').hidden=false;$('back').focus();}"""
    elif "$('episodes').onclick=" in line:
        lines[i] = line.replace("notify('?? n2-09 ?? ? 12?? ? ?? ????? 244?')", "notify('공유 n2-09 · 12구간 · 원본 메타데이터 244초')")
s='\n'.join(lines)+'\n'
s=s.replace('루틴 친구들 강아지 아닌 기존 고양이 캐릭터', '루틴 친구들 기존 고양이 캐릭터')
s=s.replace('<button id="load">공유팩</button>', '<button id="load">샘플 정보</button>')
s=s.replace('<label class="sr" for="progress">재생 위치</label>', '<div style="font-size:10px;color:var(--muted);margin-bottom:4px">현재 구간 기준 · 뒤로 15초 / 앞으로 30초</div><label class="sr" for="progress">현재 구간 재생 위치</label>')
s=s.replace("function src(e,s){return e?.sentences[s]?.audio||e?.audio||'';}", "function src(e,s){return e?.playable?e.sentences[s]?.audio||'':'';}")
s=s.replace("$('ministatus').textContent=(playing?'듣는 중':'일시정지')", "$('ministatus').textContent=(playing?'듣는 중':audio.ended?'재생 완료':'일시정지')")
# The shared sample owns all content/audio. Remove the obsolete JSON import UI entirely.
s=s.replace('<input id="datafile" class="fileinput" type="file" accept="application/json,.json">', '')
start=s.find("$('datafile').onchange=")
if start!=-1:
    end=s.find('\naudio.ontimeupdate',start)
    s=s[:start]+s[end:]
# Query theme works in the comparison hub and the independent desktop iframe.
s=s.replace("const CAT=", "if(new URLSearchParams(location.search).get('theme')==='light')document.documentElement.dataset.theme='light';\nconst CAT=",1)
s=s.replace("iframe.src=location.href.split('?')[0]+'?frame=1'", "iframe.src=location.href.split('?')[0]+'?frame=1&theme='+document.documentElement.dataset.theme")
p.write_text(s,encoding='utf-8')
print('Shared-only content/audio adapter and UTF-8 copy checked.')
