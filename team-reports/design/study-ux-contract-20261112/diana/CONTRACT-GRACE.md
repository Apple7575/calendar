# Study 공통 UX · Grace 짧은 구현 계약

2026-11-12 · 새 ‘이상해요’ 수정묶음. Diana는 소스읽기/계약만, Grace는 Study 주제/4탭 구현, root API는 Focus25 종료·사진/휴식/축하·홈높이, Ian은 홈토글→관문이에요. 앱파일/새시안/renderer/서버는 이 계약 작업에서 만들지 않아요.

읽은 기준은 calendar `e29ed04f3ca85a842d48d1c1295bfc3bec84b1e5`예요. 현재 StudyHomeScreen의 id는 **word/focus/speak/content**, label은 **단어/집중/말하기/콘텐츠**예요. bookStudy.SUBJECTS에 ‘영어’가 이미 있어요. 실제 영어선택 실패원인은 아직 미확정이며 문구 추가만으로 해결했다고 쓰지 않아요.

1. **헤더/탭:** Page ‘학습’+기존 설정을 상단1벌로 유지해요. 4탭은 같은 순서/높이/좌우폭·기존 Segments 표현을 재사용해요. 활성은 배경/글자굵기/접근성 selected로 함께 구분하고 색만으로 알리지 않아요. 44pt 이상/minHeight·큰글자 줄바꿈을 지켜요. 하위패널이 별도 전체 Page/중복 상단탭을 만들지 않아요.
2. **내용/CTA:** 활성탭의 같은 결정영역에는 주CTA 하나, 나머지 이동/관리/재촬영은 기존 보조위계를 써요. 기존 Action/색/캐릭터·오목join은 유지하고 문구는 실제 행동(계획 저장/집중 시작/대화 시작/인증 등)에 맞춰요. 초기읽기/저장중/필수값없음/실패 상태를 구분하고 오류는 해당 행동 옆, 값은 보존해요. 새 자동시작/저장/휴식/보상전환을 추가하지 않아요.
3. **영어 주제:** ‘영어’ Choice→선택표시·공부주제 입력값→계획저장/기존 시작 payload가 같은값을 유지해야 해요. 탭왕복/route 재진입에 stale요청이 현재선택을 되돌리지 않게 기존 일회소비 계약을 유지해요. 기존계획/진행타이머 주제를 새선택만으로 덮지 않아요. 키보드/큰글자에서 입력/CTA 가림을 피하고 문자열축소로 맞추지 않아요. 저장/타이머 모델 변경이 필요하면 root와 먼저 조율해요.
4. **유지할 동작:** SectionPane의 열린패널 유지/비활성 친구애니메이션 중지, section params 소비, 기존 draft/저장·진입 controller/정책을 유지해요. 홈북마크에서 focus/speak/content 요청과 일반 Study 첫진입도 같은4탭으로 연결해요. 공통디자인 통일을 이유로 패널 remount/값초기화/강제이동을 추가하지 않아요.
5. **파일경계:** StudyHomeScreen 및 필요시 Study leaf만 Grace가 선언해요. experience.tsx/ui.tsx/전역tokens를 임의로 덮지 않아요. FocusStart는 FocusRampStart 재export이고 홈 compact/secondary에서도 쓰여요. **FocusRampStart/FocusTimer/종료·사진·휴식/축하/shared컴포넌트**가 수정대상에 걸리면 실제 writer경로를 root에 확인하고 병렬수정하지 않아요. 홈카드 높이/토글/Records는 각API/Ian 오너예요. 현재 실제 파일충돌은 아직 확인되지 않았고 잠재 공유경계만 표시해요.

Grace는 착수파일/새정확SHA와 기존 경량표면 RN390의 영어선택·4탭/헤더·각대표CTA/실패·비활성 증거를 인계해요. 새렌더/서버를 지금 요청하지 않아요. 준비된 실물에서 **June1차→Diana동일SHA최종**, 큰글자/키보드/native 미재현 부분은 미검증으로 남겨요. 이것은 UX계약이며 구현·코드·정책·RN검수PASS가 아니에요.

## Grace 회신 반영 · 소유/호출 계약 확정

`contracts/grace-study-tabs-20261112.md`를 읽었어요. Grace는 **feature/grace-study-tabs-20261112**, 기준e29ed04f, `cormorant/study-tabs-20261112/tree`에서 **StudyHomeScreen.tsx + 새 StudyLandingControls.tsx + 전용tests/docs**만 작성해요. FocusRampStart/FocusStart/BookStudy/FocusTimer/공용UI는 읽기만 해요. 현재 선언된 수정파일 기준으로 API Focus25/공용UI와 실제파일충돌은 확인되지 않았어요. 범위가 바뀌면 root에 먼저 보고해요.

focus 상단의 항상 보이는 **공부 주제**는 기존 SUBJECTS+사용자주제를 읽고 기존 `BookStudy {subject}`로 넘기는 진입용 보조선택이에요. 선택만으로 저장/타이머/보상 쓰기는 0이에요. 다른 draft주제로 바꾸려면 기존 BookStudy의 switchConfirm/중복·저장/벌점 guard가 유지돼요. route의 subject 타입, 기존 switchTo/initialSubject 전달도 소스에서 읽었어요. 정확 재현·검사PASS는 아직 아니에요.

원인후보는 needsPlan에서만 Choice가 보이고 기존 draft가 있으면 Field도 숨는 조건이에요. 실제RN재현 전 확정원인이라고 쓰지 않아요. word deckId/focus subject/speak topicId(language)/content는 각각 분리하고, focus 영어선택으로 다른탭 언어/덱이 바뀌지 않아요. 기존패널보존·부모선택·주CTA controller 재사용 방향으로 UX계약을 수용해요.
