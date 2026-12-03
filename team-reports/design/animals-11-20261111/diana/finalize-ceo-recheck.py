"""Package a visual rejection, never a production authorization."""
from pathlib import Path
import json, hashlib, html
P=Path(__file__).resolve().parent
def read(p): return json.loads(p.read_text(encoding='utf-8'))
initial=read(P/'evidence/ceo-delivered-r1/intake.json')['files']
later=read(P/'evidence/ceo-recheck-r1/intake.json')['files']
findings={
('alpaca','wave'):('f0–59','기본형의 둥근 앞발과 다른 가늘고 긴 팔이에요. 어깨 접합과 둥근 손끝을 다시 설계해요.'),
('koala','wave'):('f0–59','기본형보다 가는 막대 팔이에요. 코알라 몸에 맞춘 폭·손끝·어깨 중첩이 필요해요.'),
('alpaca','lie_down'):('대표 f8/12/24/35/47','전이 중 대각선으로 찢어진 몸통, 목 아래 빈 공간, 삼각 앞발과 분리된 꼬리를 확인했어요.'),
('alpaca','look_back'):('대표 f12/15/18/43/47','몸통 수축과 몸 밖 팔·발, 머리 아래 연결 단절이 보여요. 먼 눈도 반투명하게 남아요.'),
('koala','lie_down'):('대표 f12/24/35/47','앞발이 뾰족한 삼각형으로 바뀌어요. 알파카와 같은 큰 목몸통 분리는 재현되지 않았어요.'),
('koala','look_back'):('대표 f14/18/21/43/47','먼 눈·귀가 반투명하게 겹치고 가까운 눈·코 윤곽이 간섭해요. 알파카와 같은 큰 몸통 붕괴로 기록하지 않아요.')}
rows=[]
for a,b in zip(initial,later):
    assert (a['animal'],a['action'])==(b['animal'],b['action'])
    assert hashlib.sha256(Path(a['snapshot']).read_bytes()).hexdigest()==a['sha256']
    f,n=findings[a['animal'],a['action']]
    rows.append({**a,'visual_status':'REJECTED_REWORK_REQUIRED','approved':False,'representative_frames':f,'finding':n,'later_june_r1_sha256':b['sha256'],'later_r1_is_not_new_approval':True})
checks=[]
for version in ['ceo-delivered-r1','ceo-recheck-r1']:
    for phase in ['keyposes','allframes','playback']:
        r=read(P/f'evidence/{version}/{phase}-render.json')
        assert r['render_completed'] and not r['errors'] and len(r['assets'])==6
        if phase=='allframes': assert all(len(a['frames'])==60 for a in r['assets'])
        if phase=='playback': assert all(a['actual_playback'] and a['actual_loop_count']>=2 and Path(a['video']).is_file() for a in r['assets'])
        checks.append({'version':version,'phase':phase,'assets':6,'render_errors':0,'visual_pass':False})
result={'status':'CEO_REJECTED_REWORK_PENDING','visual_passed':0,'total':6,'new_transitions_authorized':False,'mass30_authorized':False,'review_sequence':['static keyposes','all integer frames 0..59 diagnostic','normal continuous playback captured and observed'],'static_failure_does_not_authorize_new_transitions':True,'checks':checks,'assets':rows,'native_iphone_verified':False,'not_seen':['all fractional frames','native iPhone13Pro','actual CEO HTML URL','new R2 static sheets after June first review']}
(P/'CEO-RECHECK-VERDICTS.json').write_text(json.dumps(result,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
md=['# Diana · 대표님 반려 6개 시각 재검사','', '**결과: 통과0/6, 재작업 필요예요. 30개 양산·동일리깅 확장 중지를 유지해요.**','', '[실물 조사판](CEO-RECHECK.html) · [해시별 판정](CEO-RECHECK-VERDICTS.json)','', '정적 키포즈 → 정수 전60프레임 → 정상속도 실제 연속재생 순서로 직접 이미지 판정했어요. 정적에서 이미 실패했으며, 뒤 단계는 기존본의 오류 조사로만 수행했어요. 새 전이 제작 승인이 아니에요. 각 버전6개 모두 재생 중 seek 없이 2회 이상 반복을 기록했고 실제 재생 캡처를 확인했어요. 녹화 WebM도 보존했어요.','', '|동물·동작|직접 확인한 프레임|반려 근거|','|---|---|---|']
for a in rows:md.append(f"|{a['animal']} {a['action']}|{a['representative_frames']}|{a['finding']}|")
md+=['','초기 전달본과 이후 June R1은 lie_down/look_back 4개의 JSON 데이터가 달라요. 초기 삼각 파편을 나중 해시의 결함이라고 바꾸어 적지 않았어요. wave2개는 파싱한 데이터가 같고 가는 팔도 그대로예요. 이후 R1에서는 초기 큰 찢어짐이 줄지만 팔 부피·관절과 가림의 품질을 새로 승인한 것은 아니에요. 코알라 look_back ca5c5698f30d…는 별도 미승인 후보예요. 원 입력 해시는 당시 render.json 기록, 재직렬화 스냅샷 바이트 해시는 별도로 표시해요. 대표님 실제 열람 HTML 경로는 확인하지 못했어요.','', 'June의 rejection-findings.md도 읽었어요. June가 이전5개 PASS를 철회한 상태와 일치해요. 해당 문서의 정점 진행 방향·열린 앞발 fill 진단은 June 자료로 인용하며, 최종 원인 확정과 수정 제안은 Rey 담당이에요. 플레이어 full/light 차이가 원인이라는 증거는 얻지 못했어요.','', 'Nora 다음 제출: 두 종 각각 정면 기본형/팔올림/가슴낮춤/완전엎드림/3⁄4/측면 정적키포즈, 같은 배율 기본형 중첩, 라이트·다크·투명과 접합부 확대, 새 SHA예요. June1차→Diana최종 정적 통과 뒤에만 새 전이를 제작해요. 경로 정점 방향·시작점/접선 대응, 관절/앵커, 머리목가슴 겹침과 먼 눈귀팔발의 가림을 확인해요. 닫힌 둥근 손끝과 지지→가슴낮춤→뒷다리접기 순서가 필요해요.','', '한계: 정면 원본에서 측후면을 추정한 수작업2D예요. 실제3D 회전으로 표시하지 않아요. 현재 방법은 연결과 볼륨을 만족하지 못했어요. 새 정적 실물이 아직 최종 검수 단계로 제출되지 않아 R2 품질 판정은 막혀 있어요. iPhone13Pro 네이티브·모든 소수프레임은 못 봤어요. native_iphone_verified:false예요.','', '대표님 확인 필요: 검수된 수정본의 최종 품질과 이후 확대 여부예요. 지금은 재승인 질문 없이 수정 정적 게이트를 진행해요. 앱/제작자 파일·기존 검은고양이 작업은 수정하지 않았어요. 전부 끝이 아니에요.']
(P/'CEO-RECHECK-RESULT.md').write_text('\n'.join(md)+'\n',encoding='utf-8')
parts=['<!doctype html><html lang="ko"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Diana 반려 실물 재검사</title><style>body{font:16px/1.6 system-ui;margin:24px;max-width:1200px;background:#eee9e0;color:#24201d}h1{color:#9b1c20}img{max-width:100%;height:auto}section{background:white;padding:20px;margin:24px 0}video{width:min(100%,512px)}code{overflow-wrap:anywhere}summary{cursor:pointer}a{color:#692880}</style><h1>대표님 반려 · 수정 중 · 통과0/6</h1><p>내부 오류 조사판이에요. 30양산·동일리깅 확장 중지. 정적 키포즈 재검수부터 시작해요.</p><a href="CEO-RECHECK-RESULT.md">판정과 다음 조건</a><p>초기 전달본과 이후 June R1의 다른4개 입력을 분리했어요. 기술 렌더 성공은 시각 통과가 아니에요. native_iphone_verified:false</p>']
for i in range(1,5):parts.append(f'<details><summary>대표님 지적 {i}</summary><img src="evidence/ceo-recheck-r1/ceo/issue-{i}.png"></details>')
for a in rows:
    k=f"{a['animal']}-{a['action']}"
    parts.append(f'<section><h2>{html.escape(k)} · 반려</h2><p>{a["finding"]}</p><p>원 입력 기록 SHA <code>{a["earlier_render_metadata_source_sha256"]}</code></p>')
    for v,label in [('ceo-delivered-r1','초기 전달본'),('ceo-recheck-r1','이후 June R1 · 자동 승인 아님')]:
        playback=read(P/f'evidence/{v}/playback-render.json')
        q=next(x for x in playback['assets'] if x['animal']==a['animal'] and x['action']==a['action'])
        video=Path(q['video']).relative_to(P).as_posix()
        parts.append(f'<h3>{label}</h3><img loading="lazy" src="evidence/{v}/sheets/{k}-keyposes-00.png"><details><summary>전60프레임</summary><img loading="lazy" src="evidence/{v}/sheets/{k}-allframes-00.png"><img loading="lazy" src="evidence/{v}/sheets/{k}-allframes-30.png"></details><p>정상속도 실제 재생 녹화 · 2회 이상 반복</p><video controls preload="none" src="{video}"></video>')
    parts.append('</section>')
parts.append('</html>')
(P/'CEO-RECHECK.html').write_text('\n'.join(parts),encoding='utf-8')
warning='> **최신: 대표님 파일럿 반려, 통과0/6. 30양산·동일리깅 확장 중지. [재검사 결과](CEO-RECHECK-RESULT.md)가 이전 파일럿 진행 문구보다 우선해요.**\n\n'
for name in ['README.md','PILOT-CRITERIA.md','nora-notice.md','REPRESENTATIVE-QUEUE.md']:
    p=P/name
    old=p.read_text(encoding='utf-8')
    if not old.startswith(warning):p.write_text(warning+old,encoding='utf-8')
print(json.dumps({'assets_rejected':6,'phase_reports_verified':len(checks),'html':'CEO-RECHECK.html'},ensure_ascii=False))
