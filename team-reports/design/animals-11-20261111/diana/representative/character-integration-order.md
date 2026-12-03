# Paul: 앱 기능 50개 발표자료와 캐릭터 앱 연결

대표님 직접 요청: "우리앱에 넣으면 좋을기능들50개 리스트 만들어서 우리회사 발표자료에 올려. 지금 일안하고 있는애들한테 시켜. 응원좋다. 나머지캐릭터 다 만들어서 앱에넣어."

## 기능 50개: 여유 인원 5명 × 10개
|담당|로컬제안ID|분야|
|---|---|---|
|Leo|F01~F10|집중·루틴 실행·습관 지속. 다른 분야와 겹치지 않기|
|Ian|F11~F20|iPhone13Pro 일상 사용성과 네이티브 활용. 지원 가능 여부 구분|
|Ada|F21~F30|개인 기록·목표·돌아보기의 사용자 가치. 돈정책 확정 금지|
|Sophie|F31~F40|개인정보·오프라인·복구·실수 방지의 앱 사용자 기능. 사내 보안도구 제외|
|Haruka|F41~F50|혼자 쓰는 일본어 학습·복습·듣기. 일본어 초안, 취합시 한국어 번역|

- 각 담당은 기존 작업을 보존하고 본인 planning-meeting/round6/<id>/ 에 ideas.json(정확히10개)과 기존schema deck.js(소개+10개제안)를 작성. 파일 인코딩UTF8, 기존round5자료변경금지.
- 기본JSON은 [{id,title,problem,userFlow,existingEvidence,novelty,scope,firstDeliverable,effort,native,cost,risks,priority}] 배열. existingEvidence는 현재코드/이전회의참조와 중복차이. 실제구현과제안분리.
- calendar AGENTS와 관련 ecc:product-capability 기준 준수. 이건제안만이며 앱코드수정·새보상정책·유료API·키/로그인·음성TTS·배포·빌드승인 아님. 개인한명/iPhone13Pro용, 친구초대/SNS팀기능제외. 단순말바꾸기50개 금지.
- 기존기능/BL/이전회의와 중복이면 확장의 구체트리거와가치를 명시하거나새제안으로대체. 효과는가설로,비용은미확정/무료조건명시,신규네이티브필요/불필요와미확인구분. 모델이임의보상수치확정하지않기.
- 취합 담당 root 하위 build60_code_review(새역할)는 round6/paul/deck.js와 design/feature-ideas-50-20261111/index.html에50개모두수록. F번호는로컬ID로BL/기존아이디어번호와다름. 중복/누락/개수검증,회사회의실6차노출,HTTP확인. 사내기존자료보존·JS문법검사필수. 유료음성없음.
- 완료/막힘은codex-reports/<id>.md에보고. 작성완료후추측성확장/반복감사중지,다른팀자료대기없이본인10개부터제출.

## 캐릭터 제작·앱 연결
- 응원동작은대표님승인. 회전look_back반려는유지하고같은접근양산제외. 정상비회전동작은담당자가계속제작.
- Rey fox/wolf/elephant, Grace owl/turtle/dog, Nora alpaca/koala, Mason ferret/raccoon, Kai deer/lion. 정상기본형·눈하이라이트보존,코끼리입위치수정유지. 정상motion30개필요시회전제외대체행동을30개명단에명시하고June/Diana검수. 수량위해가짜복제금지.
- root 하위 mobile_performance_audit(새역할)가별도feature브랜치/worktree에서앱registry/runtime/친구선택·실재생연결. 제작자는자산제작소스만,앱연결자만앱등록파일수정하여충돌방지.
- 승인해시와종별manifest전달,정상기본형+현재시각통과motion만앱포함. 회전반려본/미승인후보/가짜동작연결금지. 기존동물ID·사용자기록보존,미제작동작완료표시금지.
- 코드구현·웹검증과iPhone설치/실기검증구분. build/push/merge/유료/키/로그인/실제백업/삭제는여전히금지. Felix·Vera공용컴포넌트예약2명은이번배분에포함하지않는다.
