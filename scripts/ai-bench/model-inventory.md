# AI 서버 함수별 모델 목록 (BL-42, 2026-11-08 · Leo)

배경: Kai 확인(공식 deprecations 표)에 따르면 **gpt-5와 gpt-5-mini는 2026-12-11에 API가 종료**됩니다. 이 모델을 쓰는 함수는 그날부터 실패할 수 있습니다.
기준은 로컬 develop db43c29입니다. 코드는 **확인**했고, 배포된 Supabase 환경값은 **확인 못 함**입니다.

| # | 함수 | 앱에서 하는 일 | 모델(코드) | 바꾸는 방법 | reasoning_effort | 12/11 영향 |
|---|---|---|---|---|---|---|
| 1 | handwriting-study | 필기 사진 읽기 → **공부 보상 인증** | `HANDWRITING_MODEL` 환경값, 없으면 **gpt-5-mini** | 환경값(배포 값은 확인 못 함) | minimal | **멈춤 위험 · 보상 경로라 1순위** |
| 2 | speaking-coach | 말하기 질문·피드백(보상 판단 relevant·repetitive) | `SPEAKING_MODEL` 환경값, 없으면 **gpt-5-mini** | 환경값(배포 값은 확인 못 함) | minimal | **멈춤 위험** |
| 3 | ai-helper | 일정 파싱·브리핑·일기 질문 등 11가지 작업 | **gpt-5-mini** (상수) | 코드 수정 + 배포 | minimal | **멈춤 위험** |
| 4 | ai-report | 일·주 리포트는 **gpt-5-mini**, 월·분기·연·기분·코치 리포트는 **gpt-5** | 상수 표 | 코드 수정 + 배포 | low | **멈춤 위험** |
| 5 | concept-lab | 개념 학습 생성 | gpt-5.4-mini-2026-03-17 | 상수 | low | 없음(종료 목록에 없음, Kai) |
| 6 | transcribe | 음성 받아쓰기 | gpt-4o-mini-transcribe | 상수 | — | 없음(종료 목록에 없음, Kai) |
| 7 | google-token-refresh | 구글 토큰 갱신 | AI 안 씀 | — | — | 없음 |

- 7개 중 **4개**가 영향을 받습니다. 그중 handwriting-study와 speaking-coach는 보상에 이어집니다.
- **effort 함정(Kai 리뷰)**: 1~3번은 `minimal`을 보냅니다. gpt-5.4-mini는 이 값을 받지 않습니다(Kai, 모델 페이지). 그래서 모델 이름만 바꾸면 요청이 거절될 수 있습니다. 모델별 effort 표가 같이 필요합니다. concept-lab은 gpt-5.4-mini에 `low`를 보내고 있습니다(**확인**).
- 가격표 `_shared/aiUsage.ts`에는 새 모델을 함께 넣어야 합니다. 표에 없는 모델은 가장 비싼 값으로 셉니다.
- **확인 못 함**: 배포된 `HANDWRITING_MODEL` · `SPEAKING_MODEL` 값, gpt-5의 공식 대체 권장 모델 이름(Kai가 deprecations 표로 확인 예정).
