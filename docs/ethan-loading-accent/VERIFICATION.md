# 검사 증거 · 2026-11-11

아래는 초기 공용 helper 커밋 `990caea0`의 검사 기록이에요. 이후 Paul 확정으로 실제 두 화면에 적용한 최신 결과는 [SCREEN-FOLLOWUP.md](SCREEN-FOLLOWUP.md)를 봐요.

- 기준: develop `764abe0aeeb26c80462f9013bfee126b0502a1ed`
- 브랜치: `feature/ethan-loading-accent-20261111`
- 변경: 새 공용 leaf/helper, 각 테스트, 본 문서 폴더만이에요. 기존 앱파일 수정·화면 적용은 0개예요.
- Jest: `node node_modules/jest/bin/jest.js src/__tests__/loadingNotice.test.ts src/__tests__/accentRoles.test.ts --runInBand --silent` → 2 suites / 18 tests PASS예요.
- TypeScript: `node node_modules/typescript/bin/tsc --noEmit` → 종료코드0, 진단없음이에요. accentRoles 추가 후 최종 실행결과까지 읽었어요.
- LoadingNotice: 기본지연, 빠른성공, 표시후실패, 표시전/후 이탈, 언마운트, 새설명/다시진입 지연, 불필요한 rerender, 즉시표시, 잘못된 delay/빈설명, dark primary, 단일 busy/무확정률 접근성 props를 확인했어요.
- accentRoles: 승인팔레트와 정확 일치, 입력불변/결과동결, light/dark의 ink/icon × soft/card/background 36개 대비쌍을 확인했어요. 새로운 배경/투명도 혼합의 대비는 입증하지 않아요.
- 독립 읽기리뷰: `loading_accent_review`가 신규4파일·실제 ui.Copy/LoadingState·Diana 사양을 확인했고 치명/중간 결함을 발견하지 못했어요. 독립 실행도 18/18 PASS, diff check PASS였어요. 리뷰어 파일수정은 없어요.
- `git diff --check` PASS예요.

## 디자인 입력 해시

`team-reports/design/accent-roles-20261111/diana/` 아래 입력을 읽었어요.

| 파일 | SHA256 |
| --- | --- |
| palette.json | d4ac000c879f2d19a3a3a4a7327c337c432ad9af8ec305fb381e2133bb65c3b9 |
| SPEC-ETHAN.md | 16022352e1ef38a6bfcdbdfa35e4ea6e65beab1f5a54626a4f8a7527773e382c |

## 미검증 / 검수 순서

테스트에서는 ui.Copy를 얇은 Text 대역으로 두므로 실제 Copy 통합 레이아웃·앱 화면 연결을 입증하지 않아요. iPhone13Pro·VoiceOver·다크/큰글자 줄바꿈·실제 색면적은 미검증이에요. 프로덕션 적용은 leaf 오너가 계약에 맞춰 진행하고 June 1차→Diana 최종에서 같은 적용 SHA로 확인해요. 본 공용 파일의 단위검사/읽기리뷰를 앱 시각 PASS로 표현하지 않아요.

실제 백업/음성/유료 API/키/저장·보상 변경, build/merge/push는 없어요.
