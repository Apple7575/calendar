# Sophie 로컬 검사 기록

2026-11-11 · 기준 `6eaf8152bfcd9c0da2dc96e084761953bed197c2`
브랜치 `docs/sophie-server-security-20261111`
worktree `C:/Users/SSAFY/orca/workspaces/routine/bladderwrack/server-security`

## 실행해서 확인한 것

| 검사 | 결과 | 경계 |
|---|---|---|
| `npm.cmd run typecheck` | exit 0, tsc 오류 없음 | tsconfig가 supabase를 제외해요. 서버 타입·SQL 검사가 아니에요 |
| 아래 Jest 8개 파일 | **8/8 파일, 106/106 테스트 통과**, exit 0 | 가짜 인증·집계·외부 응답을 써요. 유료 호출 없음 |
| 기존 화면 테스트 출력 | speakingKoLines.test.ts의 unmount에서 React act 경고 **2건** | 테스트는 통과했어요. 이번에 코드·테스트 수정은 안 했어요 |
| 문서 검사 | Markdown 6개·상대 링크 4개·배포 필수 카드·문서만 변경·Co-Authored-By 없음 통과, diff 공백 검사 통과 | 첫 PowerShell→Node 파이프 검사는 한글 문자열 인코딩으로 실패했고 Unicode escape로 재실행해 통과했어요. 최종 결과는 codex-reports/sophie.md에도 덧붙여요 |

실행한 테스트:

```powershell
npm.cmd test -- --runInBand --watch=false --runTestsByPath src/__tests__/aiModels.test.ts src/__tests__/aiUsageServer.test.ts src/__tests__/aiUsage.test.ts src/__tests__/aiUsageScreen.test.ts src/__tests__/speakingEnglish.test.ts src/__tests__/speakingFeedbackJa.test.ts src/__tests__/speakingKoLines.test.ts src/__tests__/speakingCalls.test.ts
```

새 worktree에는 node_modules가 없어 기존 calendar/node_modules를 가리키는 로컬 junction을 만들었어요. 패키지 설치·업데이트는 하지 않았고 앱 소스는 기준 커밋 그대로예요. 계정·키·.env를 읽지 않았어요.

## 아직 확인하지 않은 것

- BL-96 `6fdc5a7e`는 별도 브랜치에서 코드·migration·기존 테스트 **내용을 읽기만** 했어요. 위 106개 결과에 그 브랜치 시험은 포함되지 않아요. 기준 코드에 없는 회상·사진 판정을 통과라고 표시하지 않아요.
- Deno 명령은 이 셸 PATH에서 찾지 못했어요. 설치하지 않았고 Deno 타입/실행 검사는 미실행이에요. SQL/RLS·동시성은 로컬 DB를 띄우지 않아 미실행이에요.
- 원격 함수 버전·JWT 설정·허용 목록·모델 설정·상한·DB 상태는 미확인이에요. 권한이 있다고 가정하지 않아요.
- 실제 앱 빌드·웹 미리보기·iPhone 13 Pro·서버 배포·유료 품질 시험·coverage·전체 Jest는 실행하지 않았어요. package.json에 별도 build/lint 스크립트가 없어 실행하지 않았어요.
- 실제 키 노출·백업 내용·서버 로그·과거 배포물은 검사하지 않았어요. 런타임·권한 변경이 없어 Screen Time 검사는 이번 문서 작업의 대상이 아니에요.

**판정:** 문서와 설계 리뷰에 쓸 수 있어요. 운영 배포 승인은 아니에요. 다음은 Paul의 최종 후보 확정과 대표님 전용 설정 확인이에요.

공식 공개 문서는 11/11 읽었어요: [모델 종료표](https://developers.openai.com/api/docs/deprecations), [OpenAI 사용 제한과 알림](https://help.openai.com/en/articles/9186755-managing-projects-in-the-api-platform), [Supabase getUser](https://supabase.com/docs/reference/javascript/auth-getuser), [Expo 공개 환경변수](https://docs.expo.dev/guides/environment-variables/). 실제 서비스 로그인은 하지 않았어요.
