# 대표님 동물 결정 반영 · Theo

별도 브랜치 `feature/theo-black-cat-six-20261112`, base `8fa7e90da460b6356f10184ba2add16028ff2fc9`예요. idle8 `e62afb19`를 합치지 않았고 develop/빌드61에 이번 동물 등록분을 병합하지 않아요. 다음 빌드 때 재승인이 필요해요.

## C05 정확6 등록 준비

June 문서 `orders/june-c05-six-technical-20261112.json` SHA `a7dfa01ca77fb587b2242e8956cfbfd5873b4464cdfd7f497c99476995059202`, 결정문 SHA `7ba54dd9733231040beaf4520321c741778abba210846f9129b6d50787efc18b`에 근거해요. 최신 결정3은 대표님 기존 품질 승인 + June 기술 확인 후 등록하는 범위예요. 이를 June/Diana 새 시각 최종 승인으로 표시하지 않아요.

|슬롯|동작|원본 SHA256|
|---|---|---|
|A61|run|a956b7893bc9de7a365e186cc834d30455b27c8e50a934cd216789162c7d6199|
|A62|running_leap|b68757ca60e81c619ba477d2ee29182c5f1177ef9c44d8472c9e3abba1a9ce29|
|A63|land|3c48eb4e1513e85e2a42d30b0f430d334d55a764d3d76071d2b97fed70c45bf7|
|A64|tiptoe|6bd964ea3fccad1171b7f5ba7210ac425f83fadda803c5c5638d8c789516ff49|
|A65|rub_eye|7c5b66a7ee4616baf728306be9ad45b89c3157ac44603211803bbe53789cb8ad|
|A66|prepare_to_pounce|5e7d542bbff7a90515bcac6b024fd6258f87c4b387b3141093051e1facbeca2b|

원본 절대경로/새 runtime 파일/June 기술상태와 정책은 `assets/animals/runtime/approved-black-cat-six.json`에 있어요. `register-black-cat-six.cjs`는 June 정확6의 PASS·SHA·원본/기존 snapshot 바이트를 먼저 확인한 뒤 복사해요. chase_tail은 허용 목록에 없어요. 기존 A01~A60을 덮지 않기 위해 새 독립 슬롯6개를 추가했고 generator의 ID union이 이를 lazy require로 만들어요.

원본 JSON·body geometry·source scale·fit·기존 정상 동작·C01~04 선택 제외·기존 idle 순서는 그대로예요. 기존 importer/checker도 원래60슬롯의 고정 digest와 새6의 별도 승인표를 각각 검증하도록 맞췄어요. 새6은 현재 기존 동작검수 화면의 선택 경로에 연결되며, 루틴/보상 이벤트를 임의로 추가하지 않았어요.

고유 등록은 C0529 + Nora6 =35개예요. 새 표준30 대상만 보면 C0526+Nora6=32개예요. 기존 C05의 look_back/twirl/roll_onto_back 연결3개는 원본/기존 동작 보존 범위로 남기고, 새4대체 제작 완료로 세지 않아요. chase_tail은 등록하지 않았어요.

## 동작 매핑·현황·대기열

4칸만 look_back→look_up, twirl→front_limb_taps, roll_onto_back→doze_front, chase_tail→inspect_paw로 바꿨어요. 나머지26은 유지해요. 390행 `action-status-390.csv`와 회사 `review/animals-13-390-actions.csv`, `animals-13-action-map.md`, `animals-13-theo-progress.md`에 반영했어요. 이전 보고 원문은 orders의 previous 폴더에 보존했어요.

기존 Rey164행 스냅샷을 같은 SHA 파일로 대조한 새 표준 후보128개는 전체 최신 제작/시각 완료 수가 아닌 최소 확인치예요. 원래 회전4개와 미승인 다른 대체32개를 표준 완료 모수에서 빼고 원본은 보존해요. June/Diana 시각·June 기술·별도 branch 등록은 각각 다른 열이에요.

회사 `orders/theo-animal-decisions-20261112/render-queue.json`은 새 순서·원본 SHA·runner SHA·single mutex·busy75 무반복 조건을 담아요. C05 재렌더 없음→정적 등록 진단1장→Nora 승인 어깨 기준을 유지한 앞발 수정 후 새 SHA→원래26의 작은 묶음→승인된4대체 순이며 기존 root 토큰/작업을 선점하지 않아요. Nora R3 새 축은 반려 이력으로 두고 그대로 재렌더하지 않아요. R2 참조를 새 수정본이라고 세지 않아요.

## 검사와 웹 캡처

공용 `ops/run-routine-check.ps1`의 `Local\RoutineAppReviewCPU`로 각각 한 번씩 직렬 실행했고 busy 재시도는 없어요.

- tsc: 12:22:11.412Z~12:22:47.149Z, 종료0·진단0.
- 관련 Jest: 12:23:50.467Z~12:23:57.744Z, runtime/expanded/presentation/cast/idle/mascot/새6 **7파일35/35 PASS**.
- 좁은 웹 진단: 12:24:31.424Z~12:24:37.837Z, 390px 캡처1장·overflow/page error0·실제 generated module의 startup require는 manifest1개뿐·반복 require 캐시 객체 동일.
- importer 보존 회귀: 12:26:02.766Z~12:26:03.320Z, **3/3 PASS**. 공용 mutex는 finally 반납됐어요.

`web-evidence/registration-390.png`를 직접 확인했어요. **실제 loader를 독립 실행해 대조하고 기존 동일 SHA의 f0 PNG6개를 보여주는 정적 진단 페이지**예요. 실제 RN 앱 화면, 동작6 새 렌더/연속 시각 판정, 실기 성능이 아니에요. 새 Metro/서버/전체 suite/새 Lottie 렌더는 없어요. native_iphone_verified:false예요.

회사 웹: `http://127.0.0.1:8300/design-files/theo-c05-six-20261112/index.html`. 준비 명령은 `run-routine-check.ps1 -Mode typecheck`, 지정7파일 `-Mode jest`, 이 프로젝트의 `scripts/capture-black-cat-six-web.cjs`와 `scripts/approved-friends-approval.test.cjs`를 각각 `-Mode node`로 실행하는 방식이에요.

대표님 확인 필요: 다음 빌드 동물 포함 재승인, root의 별도 브랜치 통합 시점은 남아요. 빌드61 포함/develop 병합·push·EAS는 하지 않아요.
