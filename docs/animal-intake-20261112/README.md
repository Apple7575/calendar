# Theo · 동물 승인 소스와 앱 연결 준비

**검사 완료:** Paul의 명시적 CPU 슬롯 승인 후 10초 기다려 한 번 시작했어요. tsc 종료0/진단0, 관련 동물 Jest6파일33/33 PASS, 승인 Node 회귀12/12 PASS 결과를 읽었어요. 최초 Node1건은 정상 거부 메시지가 테스트 기대 문구와 달랐고 assertion 문구만 수정한 뒤 Node만 재검사했어요. 앱 코드는 바뀌지 않아 tsc/Jest는 반복하지 않았어요. CPU는 #general364로 즉시 반납했어요. 전체 suite/Metro/렌더/빌드는 실행하지 않았어요. 아래 슬롯 대기 기록은 준비 당시 이력이에요.

**최신 상태: Diana exact 최종 승인 수신 후 idle8개를 이 feature worktree에 등록했어요.** fox/wolf/elephant/owl/turtle/dog/ferret/raccoon A01만 새 immutable 파일로 연결했어요. 기존 JSON·display-fit.json·종/슬롯 순서와 lazy loader 본문은 보존했어요. 등록 결과8/8 원본/실제파일/manifest 승인 SHA와 literal require 대조 PASS예요. 고유 동작은 C0523+Nora6=29개로 변함없어요. C05 미연결7은 별도 검수 대기예요. tsc/Jest 슬롯은 아직 미배정이라 미실행·미커밋이며 통합/배포/실제 runtime 화면 PASS를 뜻하지 않아요. 아래 준비 시점의 pending 기록은 이력으로 보존해요.

기준은 develop `2a52c172d92b7c0bea2e1802fd849f821e175daf`, 브랜치는 `feature/theo-animal-allowlist-20261112`예요. Rey의 `team-reports/review/animals-13-action-matrix-20261112.html` 실제 164행과 파일 SHA를 읽었어요. 164개는 검은고양이30 + 신규12종134예요. 이 문서의 제작/등록은 새 시각 합격이나 실기 검증을 뜻하지 않아요.

## 준비한 코드

- 신규 동작 양검수 PASS는 현재 알파카·코알라의 wave/cheer/lie_down 각3개, 총6개이고 이미 실 loader에 있어요. 새 동작 등록 수는 **0개**예요. 이6개를 다시 늘려 세지 않았어요.
- 신규12종 기본형12 + 동작6의 manifest에 `approved_source_sha256`, `approved_source`, `approval_scope`를 명시했어요. 기본형 승인을 동작 승인으로 승계하지 않아요.
- `approved-motion-allowlist.json`에 Diana 원본 승인 문서 SHA·동작 SHA·June/Diana PASS·정확한 슬롯을 고정했어요. importer는 고정 승인 SHA/원본 바이트가 다르면 거부하며 모든 입력을 검사한 뒤에만 쓰기 시작해요. 누락 intake 때문에 기존 정상 동작이 사라지는 것도 거부해요.
- loader 생성기와 검증기는 자기 신고 provenance뿐 아니라 고정 승인표와 원본 SHA·활동 슬롯을 대조해요. 하이라이트 수정본의 새 SHA가 미승인이면 등록할 수 없어요. 기존 승인 바이트를 새 하이라이트 승인으로 표시하지 않았어요.
- C01~C04 선택 제외와 표시 alias, 13종 선택, runtime fit, 검은고양이 기준, 원본 source scale, 보상/원장/저장 코드는 변경하지 않았어요. 모든 runtime 애니메이션 JSON과 display-fit.json 바이트를 보존했어요.

## 검은고양이 7개

`run`, `running_leap`, `land`, `tiptoe`, `rub_eye`, `chase_tail`, `prepare_to_pounce`예요. 원본 SHA/512×512/30fps/유효 프레임·벡터·외부 이미지/표현식/마스크/효과 없음은 정적으로 확인했어요. 원본30 품질 인정과 기준 wave SHA는 `pending-black-cat.json`에 남겼어요.

개별 June/Diana 전 동작 시각 PASS 범위는 확인하지 못했어요. June 기존30 문서는 표본 관찰이며 연속 동작 전체 판정을 뜻하지 않아요. 따라서 **7개 모두 pending, approved_source_sha256=null, loader/manifest 미등록, 활동 슬롯 미배정**이에요. 후보 파일 자체의 SHA는 candidate_source_sha256에 따로 기록했어요. 기술 검사만으로 등록시키지 않아요. 검수 필요 조건은 정확한 원본·기본형 참조 SHA, June1차와 Diana최종의 동작/연속성 범위 확인이에요. 제작자 파일은 수정하지 않았어요.

## 고유 등록 수와 실제 활동 연결

|구분|고유 파일 동작|등록 슬롯|실제 호출 경로|
|---|---:|---|---|
|기존 검은고양이|23/30|기존 A01~A60의 중복을 제거했어요. read_book은 기본30 밖이에요.|idleMotion은 wave/yawn/lick_paw/scratch_ear/look_back/sit 6개를 순환해요. 각 활동의 A슬롯은 animalScene/routineAnimalAction 등 기존 호출을 유지해요. 23개를 모두 별개의 활동 이벤트라고 세지 않아요.|
|알파카|3|A02 wave, A23 cheer, A45 lie_down|탭 반응·idle 자동 순환, ExperienceOverlay의 review-complete 장면은 C09 A23을 사용해요. A45는 선택 친구 자동 순환 경로에도 있어요.|
|코알라|3|A02 wave, A23 cheer, A45 lie_down|탭 반응·idle 자동 순환, ExperienceOverlay의 focus-rest 장면은 C15 A45를 사용해요. A23은 선택 친구 자동 순환 경로에도 있어요.|
|나머지 신규10종|0|A01 기본형만|활동 동작이 없으면 같은 친구의 A01로 fallback해요. 미검수 제작 파일을 연결하지 않아요.|

소스 경로: `src/lib/idleMotion.ts`의 preparedTurns/IDLE_TURNS, `AnimalMascot.tsx`의 tap/current, `animalSceneRoles.ts`의 역할, `ExperienceOverlay.tsx`의 `mode:'scene'` 호출이에요. mood celebrate/기존 success의 A25 같은 별도 요청은 신규종에 직접 등록돼 있지 않으므로 idle fallback이며, A23과 같은 동작이라고 집계하지 않아요. 활동 이벤트/보상 규칙을 새로 바꾸지 않았어요.

`action-connections.csv`는 고유164개 각각의 실제 require+manifest+바이트 SHA를 확인한 슬롯표예요. 신규6 + 기존23 = 현재29개이며 기본형과 read_book을 제외해요. 여러 A슬롯이 같은 파일을 읽어도 고유 동작은1개예요.

## 검사와 재현

작은 Node 회귀검사8/8 PASS: 승인12+6 정상, 변경 기본형 거부, 자기 신고 위조 거부, 변경 동작 intake SHA 거부, 후반 입력 누락 시 쓰기0, 승인 SHA 누락 loader 생성 거부, 변경 motion metadata 거부, 다른 활동 슬롯 오배정 거부예요. `check-approved-friends.cjs`, 실제164파일·등록29·미연결7 기술 검사, diff 공백 검사도 PASS예요.

```powershell
node scripts/prepare-animal-allowlist.cjs <Diana-APP-MOTION-ALLOWLIST.json> <animals-11-source-root>
node scripts/generate-animal-registry.cjs
node scripts/check-approved-friends.cjs
node --test scripts/approved-friends-approval.test.cjs
python scripts/audit-animal-intake.py <Rey-matrix.html>
```

tsc와 관련 Jest는 root CPU 슬롯 요청 상태예요. Ian 예약을 존중해 아직 실행하지 않았고 결과 확인 전 커밋하지 않아요. 요청 명령은 `npm.cmd run typecheck` 다음 동물 runtime/expanded/presentation/cast/idle/mascot 관련 Jest `--runInBand --coverage=false`를 순차 실행하는 것이에요. 전체 suite·대량 렌더·Metro·빌드·merge·push는 실행하지 않아요.

대표님 확인 필요: 고양이7의 정확한 시각 검수 범위와 원본 승인 해시 확인이 남아요. 승인 lie_down2개는 기존40KB 목표를 초과한 116,726B/108,051B 원본이며 임의 경량화하지 않았어요. 이번에는 렌더·앱 실행·iPhone13Pro 재생/성능을 확인하지 않았어요. `native_iphone_verified:false`예요.

## 추가 수신 · 하이라이트 idle8 / C05 인계

root의 추가 허용 범위는 fox/wolf/elephant/owl/turtle/dog/ferret/raccoon **idle8개만**이에요. June stage01/02의 현재 원본·검수 snapshot SHA8/8을 대조했고 각 파일은 기존 runtime과 비교해 **눈2개 레이어의 shapes만 변경**, 몸/기타 레이어 geometry 및 모든 레이어 transform/parent는 같아요. 이름/제작 metadata 외 canvas/fps/timing도 같아요. 이것은 정적 변경 범위 확인이며 새로운 시각 판정이 아니에요.

`pending-idle-highlights.json`에 이전/새 해시·새 immutable runtime 경로·June 문서 SHA를 고정했어요. Diana exact final은 아직 수신하지 않아 **idle 교체0, 고유 동작 추가0**이에요. `apply-idle-highlight-approvals.cjs`는 같은 SHA의 `{rows:[{animal,action:'idle',sha256,diana:'PASS_BASE_HIGHLIGHT'}]}` 명시 판정만 적용하도록 준비했어요. 실제 Diana 판정 문서의 구조/범위를 읽은 뒤 동일 의미의 필드를 대조해야 해요. pending/다른 SHA/미검수 motion은 적용하지 않으며 승인된 종부터 독립 적용해요.

교체 시 기존 JSON을 덮지 않고 해시를 붙인 새 파일을 만들고 기존 A01 lazy require의 **경로만** 교체해요. loader의 종/슬롯 순서·require 함수·모듈 캐시 동작과 동작 개수는 유지해요. 앱 startup에서 새 자산 전체를 읽는 코드나 eager import를 추가하지 않아요. 기존 display-fit.json의 숫자/원본 source 해시 참조와 원본 파일을 모두 보존해요. 새 원본의 비눈 geometry와 transform 불변이므로 fit 정책을 새로 계산하지 않아요.

C05 인계: `c05-seven-review-handoff.json/csv`를 회사 `team-reports/review/theo-c05-seven-20261112/`에도 제공했어요. 7개 각각 action/절대JSON/SHA, 같은 SHA의 기존 snapshot, Theo 105개 주요 PNG·contact/96px, June 189개 주요/경계 PNG, 기존 판정 범위를 담았어요. GIF·별도 phases·all60 시각 PNG는 이 검증된 묶음에 미보유라고 표시했어요. geometry60 검사와 전체 연속 시각 합격을 구분해요. #general359로 June/Diana/root에 인계했으며 정상 C0523/Nora6에 HOLD를 걸지 않았어요.

CPU 상태: MasonUI6→rootRN4→NoraR2/본인 순서 조율을 수신했고 tsc/Jest는 실행하지 않았어요. 신규 idle importer 회귀4개를 추가 준비했으며 **아직 실행하지 않았어요**. 이전 작은 Node8 PASS는 이전 준비 revision의 결과이고 최신 변경 재검사는 슬롯 뒤에 해요. 현재 새 검사는 idle8 정적 preflight와 Node 문법·diff 공백 검사만이에요. 커밋은 없어요.

## Diana 최종 수신 후 · idle8 실제 등록 결과

Diana 회사 문서 `idle-highlight-final-20261112/APP-IDLE-HIGHLIGHT-ALLOWLIST.json`의 `PASS_BASE_HIGHLIGHT_IDLE_EXACT_SHA`, `allow_exact_idle_registration:true`, June PASS, source geometry 불변·scale 추가 없음과 같은 SHA만 적용했어요. 최종 문서 SHA는 `e880f6a86f8134755a98a02dc8dfa08b20d24c77d37169696fd9101025b3a60b`예요. 실제 JSON 바이트를 바꾸거나 추가 scale을 곱하지 않았어요.

`idle-registration-result.json/csv`에 기존 ID·A01·실제 runtime 경로·최종 SHA8개를 기록했어요. `diana-idle-final-snapshot.json`에 승인 문서를 그대로 보존했어요. 고정 base allowlist에는 이전 승인 해시/경로 이력을 남겼고 provenance/manifest의 승인 source SHA를 새 exact 파일로 맞췄어요. 새 immutable 파일8개 외 기존 Lottie/fit 바이트는 보존됐어요.

등록 후 작은 정적 검사 PASS: 원본/June/Diana/등록파일 SHA8, 기존 JSON8/fit 해시 보존, C01~C05 manifest 보존, 총17ID/기존318슬롯 보존, 새 require8경로를 원래 경로로 되돌려 비교했을 때 전체 loader 본문·순서 동일, 신규 동작6/고유동작29 유지, `check-approved-friends.cjs`예요. tsc/Jest/최신 importer 회귀 suite는 여전히 root CPU 슬롯 뒤에 실행해요. 이번 디자인 승인을 새 runtime 화면·기기·성능 PASS로 확대하지 않아요.
