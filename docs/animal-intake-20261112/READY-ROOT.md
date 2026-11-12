# Theo → root · 검사 슬롯 직전 준비 보고

2026-11-12 · 아직 tsc/Jest/최신 회귀 suite 실행0, 커밋0이에요. Rey fox1 렌더 슬롯 반납과 root의 명시적 다음 슬롯 지시 전에는 실행하지 않아요.

- worktree: `C:/Users/SSAFY/orca/workspaces/routine/coho/animal-allowlist-20261112`
- branch: `feature/theo-animal-allowlist-20261112`
- 내 base/HEAD: `2a52c172d92b7c0bea2e1802fd849f821e175daf` · 현재 main 저장소 develop 관측: `99b7dd09ae2345c38c3c48f5a11c76ff32228fac`예요. rebase/merge/push 없이 WIP를 보존해요. root 최종 적용 범위는 이 소스 묶음이에요.
- 현재 새 등록 범위: C06 dog, C07 fox, C08 owl, C10 ferret, C11 turtle, C13 wolf, C16 raccoon, C17 elephant의 **A01 idle8 경로 교체만**이에요. 각 immutable JSON 파일명·전체 해시는 `idle-registration-result.csv`에 있어요. Diana 문서 SHA `e880f6a86f8134755a98a02dc8dfa08b20d24c77d37169696fd9101025b3a60b`의 동일8개예요.
- 실제 고유 동작: C0523 + C09 alpaca3 + C15 koala3 =29개 유지예요. idle8을 동작8 증가로 세지 않아요. 미검수 신규 motion 등록0, source scale/geometry·fit 수정0, old JSON8 보존, C01~04 선택 제외 유지예요. loader 종/슬롯 순서와 lazy require 본문은 경로8 외 동일해요. eager Lottie 파싱을 추가하지 않았어요.

## 실제 ready 소스 목록

`ready-sources.json`에 변경/추가 파일 전체의 상대경로·바이트·SHA256을 고정해요. 주요 묶음은 다음과 같아요.

1. 앱: `assets/animals/runtime/{manifest,approved-base-allowlist,approved-friends-provenance,approved-motion-allowlist}.json`, exact 하이라이트 JSON8개, `src/features/routine/animalAssets.ts`예요.
2. 승인/등록 도구: `scripts/{import-approved-friends,apply-idle-highlight-approvals,generate-animal-registry,check-approved-friends}.cjs`, `scripts/lib/animal-approval.cjs`예요.
3. 회귀/실행 파일: `scripts/{approved-friends-approval,idle-highlight-approval}.test.cjs`, `scripts/run-theo-animal-checks.ps1`예요. 최신 idle 적용 뒤 회귀 재실행은 아직0이에요.
4. 사전검사/인계: `scripts/prepare-{animal-allowlist,idle-highlight-plan}.cjs`, `scripts/{audit-animal-intake,prepare-cat-seven-handoff,verify-idle-highlight-registration}.py`, 이 docs 폴더의 해시·CSV·승인 원문/결과예요.

## 슬롯 승인 뒤 정확한 명령

현재 실행하지 않았어요. 명령 파일에는 `-CpuSlotApproved` 없이는 시작하지 않는 guard가 있고, 한 단계 실패 시 다음 단계를 실행하지 않아요. 결과는 `docs/animal-intake-20261112/check-runs/<시각>/`에 각각 보존해요.

```powershell
Set-Location 'C:/Users/SSAFY/orca/workspaces/routine/coho/animal-allowlist-20261112'
powershell -NoProfile -File scripts/run-theo-animal-checks.ps1 -CpuSlotApproved
```

파일 내부 순서예요.

```powershell
npm.cmd run typecheck
npm.cmd test -- --runInBand --coverage=false --watch=false --runTestsByPath src/__tests__/animalRuntime.test.ts src/__tests__/animalExpandedRuntime.test.ts src/__tests__/animalPresentation.test.ts src/__tests__/animalCast.test.ts src/__tests__/animalIdleMotion.test.ts src/__tests__/animalMascotBlackCat.test.ts
node --test scripts/approved-friends-approval.test.cjs scripts/idle-highlight-approval.test.cjs
```

전체 suite·서버·Metro·렌더·빌드는 포함하지 않아요. 최신 tsc/관련 테스트 결과를 읽은 뒤에만 커밋하고 Co-Authored-By 줄을 넣지 않아요.

## C05 7개 실제 인계

June 요청의 7개 action/절대JSON/전체SHA·기존 실물 경로 목록은 회사 `team-reports/review/theo-c05-seven-20261112/c05-seven-review-handoff.json`과 CSV예요. #general359로 실제 전달했고 **#general362에 7행의 action/절대경로/전체SHA를 본문으로 다시 실제 전송**했어요. 기존 Theo105 주요 PNG와 June189 주요/경계 PNG, contact/96px 및 표본 판정 범위를 포함해요. GIF/별도phases/all60 시각 PNG는 검증된 묶음에 미보유라고 표시했어요. 새 렌더0, June1차→동일SHA Diana최종 전 미등록이에요. CEO 기존30 품질 승인과 개별 내부 시각 판정을 분리해 정상 C0523/Nora6에 HOLD를 걸지 않아요.

못 본 것: 새 runtime 화면·새앱 startup 실측·iPhone13Pro/성능·최신 main99b7 통합 검사예요. `native_iphone_verified:false`예요. 대표님 확인 필요: C057 내부 exact 시각 판정은 June/Diana 후속 범위로 남아요. 지금 추가 디자인/fit 결정은 없어요.
