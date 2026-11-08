# AI 서버 함수별 모델 목록 (BL-42, 2026-11-08 · Leo)

배경: Kai 확인(공식 deprecations 표)에 따르면 **gpt-5와 gpt-5-mini는 2026-12-11에 API가 종료**됩니다. 이 모델을 쓰는 함수는 그날부터 실패할 수 있습니다.
기준은 로컬 develop db43c29입니다. 코드는 **확인**했고, 배포된 Supabase 환경값은 **확인 못 함**입니다.

| # | 함수 | 앱에서 하는 일 | 모델(코드) | 바꾸는 방법 | reasoning_effort | 12/11 영향 |
|---|---|---|---|---|---|---|
| 1 | handwriting-study | 필기 사진 읽기 → **공부 보상 인증** | `HANDWRITING_MODEL` 환경값, 없으면 **gpt-5-mini** | 환경값(배포 값은 확인 못 함) | minimal | **멈춤 위험 · 보상 경로라 1순위** |
| 2 | speaking-coach | 말하기 질문·피드백(보상 판단 relevant·repetitive) | `SPEAKING_MODEL` 환경값, 없으면 **gpt-5-mini** | 환경값(배포 값은 확인 못 함) | minimal | **멈춤 위험** |
| 3 | ai-helper | 일정 파싱·브리핑·일기 질문 등 11가지 작업 | **gpt-5-mini** (상수) | 코드 수정 + 배포 | minimal | **멈춤 위험** |
| 4 | ai-report | 일·주 리포트는 **gpt-5-mini**, 월·분기·연·기분·코치 리포트는 **gpt-5** (→ 결정 #42로 둘 다 sol, 배포 전) | 상수 표 | 코드 수정 + 배포 | low | **멈춤 위험** |
| 5 | concept-lab | 개념 학습 생성 | gpt-5.4-mini-2026-03-17 | 상수 | low | 없음(종료 목록에 없음, Kai) |
| 6 | transcribe | 음성 받아쓰기 | gpt-4o-mini-transcribe | 상수 | — | 없음(종료 목록에 없음, Kai) |
| 7 | google-token-refresh | 구글 토큰 갱신 | AI 안 씀 | — | — | 없음 |

- 7개 중 **4개**가 영향을 받습니다. 그중 handwriting-study와 speaking-coach는 보상에 이어집니다.
- **effort 함정(Kai 리뷰)**: 1~3번은 `minimal`을 보냅니다. gpt-5.4-mini는 이 값을 받지 않습니다(Kai, 모델 페이지). 그래서 모델 이름만 바꾸면 요청이 거절될 수 있습니다. 모델별 effort 표가 같이 필요합니다. concept-lab은 gpt-5.4-mini에 `low`를 보내고 있습니다(**확인**).
- 가격표 `_shared/aiUsage.ts`에는 새 모델을 함께 넣어야 합니다. 표에 없는 모델은 가장 비싼 값으로 셉니다.
- **확인 못 함**: 배포된 `HANDWRITING_MODEL` · `SPEAKING_MODEL` 값.

## 공식 대체 모델 (Kai, 2026-11-08, OpenAI deprecations·모델 페이지, Standard USD/1M)
| 지금 | 공식 대체 | 입력 · 출력 | 지금 대비 | reasoning_effort |
|---|---|---|---|---|
| gpt-5 (1.25 · 10) | **gpt-5.6-sol** | 4 · 20 | 약 3.2배 · 2배 | none·low·medium(기본)·high·xhigh·max |
| gpt-5-mini (0.25 · 2) | **gpt-5.6-terra** | 2 · 12 | 8배 · 6배 | none·low·medium(기본)·high·xhigh·max |
| (후보) | gpt-5.4-mini-2026-03-17 | 0.75 · 4.5 | mini의 3배 · terra의 약 1/3 | none(기본)·low·medium·high·xhigh |

- Kai 의견(추정): mini 자리는 gpt-5.4-mini를 먼저 재고, 품질이 못 미치면 terra를 재 봅니다. gpt-5 자리(리포트)는 sol이 공식 대체지만 가장 비싸서, terra·5.4-mini로 충분한지 함께 잽니다.

## BL-42 코드 (feature/bl42-model-migration, 운영 값은 바꾸지 않음)
- `supabase/functions/_shared/models.ts`를 새로 만들었습니다.
  - `DEFAULT_MODELS`: 지금 운영 값 그대로입니다.
  - `MODEL_ENV`: 함수마다 환경값으로 바꿀 수 있습니다. HANDWRITING_MODEL · SPEAKING_MODEL은 원래 이름 그대로이고, HELPER_MODEL · REPORT_LIGHT_MODEL · REPORT_DEEP_MODEL을 새로 만들었습니다.
  - `effortFor`: 모델마다 받는 값을 고릅니다. minimal이 없는 모델은 low, 모르는 모델은 보내지 않습니다.
  - `RETIRES`: 종료일을 적어 둡니다.
- handwriting-study · speaking-coach · ai-helper · ai-report가 이 파일에서 모델과 effort를 읽습니다. 요청 내용은 지금과 같습니다(minimal/low 그대로, 테스트로 확인).
- `_shared/aiUsage.ts` 가격표에 gpt-5.6-sol · gpt-5.6-terra를 더했습니다. "표에 없는 모델 = 가장 비싼 값"이 이제 sol 값이 되고, 테스트도 맞췄습니다.
- `scripts/check-handwriting-edge.cjs`도 고쳤습니다. **develop에서도 이미 실패하고 있었습니다**(BL-22 `meterFor`를 흉내 내지 않아서). 이제 집계는 가짜로, models.ts는 진짜로 읽고, 모델·effort가 지금 값인지도 봅니다.
- 실제로 바꾸는 법(승인 뒤): 시험 결과를 보고 `DEFAULT_MODELS`를 한 줄 고치거나 Supabase 환경값을 넣은 뒤 함수 4개를 배포합니다. 배포 전에 배포된 환경값이 옛 모델로 덮어쓰고 있지 않은지 봅니다.

## 리뷰 때 볼 것 (Sophie)
- **store:false (Paul 결정 11/8, 반영함)**: ai-helper와 ai-report가 OpenAI에 `store:false`를 보내지 않고 있었습니다. 두 함수에 넣었습니다.
  - 필기·말하기·concept-lab은 원래 보내고 있었습니다.
  - jest(aiModels.test.ts)가 실제 함수 코드를 돌려, 나가는 요청에 `store:false`·모델·effort가 들어 있는지 봅니다. concept-lab은 예산 표가 있어야 돌아서 소스로 확인합니다.
  - transcribe(음성 받아쓰기)는 다른 주소(audio/transcriptions)로 파일을 보내는 방식이라 넣지 않았습니다. 그 주소가 store 값을 받는지는 **확인 못 함**입니다.
  - Sophie 리뷰를 요청할 곳입니다.

## 결정과 배포 계획
### 결정 #42 (대표님, 11/8): 리포트 두 자리 모두 gpt-5.6-sol
- `DEFAULT_MODELS.reportLight`·`reportDeep` = `gpt-5.6-sol`로 바꿨습니다. 근거는 블라인드 비교 3개 모두 1등입니다(`results-2026-11-08.md`).
- effort는 `low` 그대로입니다(sol은 low를 받음). 가격표에 sol이 이미 있습니다(4 · 20).
- 필기·말하기·도우미(mini 자리)는 아직 gpt-5-mini입니다. 필기 사진 시험 뒤 정합니다. 그 전에는 테스트가 "종료 예정 모델을 쓰는 기본값은 이 셋뿐"인지 지킵니다.

### 배포 (목표 11/22, BL-32·BL-44와 묶음)
1. 배포 직전에 대표님께 다시 여쭙니다(Paul).
2. 배포 전 확인
   - Supabase에 `REPORT_LIGHT_MODEL`·`REPORT_DEEP_MODEL`·`HANDWRITING_MODEL`·`SPEAKING_MODEL`·`HELPER_MODEL` 환경값이 남아 있으면 기본값을 덮어씁니다. 원하는 값인지 봅니다(대표님/Paul, 값은 출력하지 않음).
   - 전체 jest와 `node scripts/check-handwriting-edge.cjs`를 돌립니다.
3. 배포 대상: `ai-report`·`ai-helper`·`handwriting-study`·`speaking-coach`. 공통 파일 `_shared/models.ts`·`_shared/aiUsage.ts`가 바뀌어서 이 넷을 함께 배포합니다.
4. 되돌리기
   - 12/11 전에는 `REPORT_*_MODEL` 환경값을 옛 모델로 넣어 되돌립니다. 함수를 다시 배포해야 하는지는 **확인 못 함**이라, 되돌릴 때 확인합니다.
   - 12/11 뒤에는 2등 `gpt-5.6-terra`로 되돌립니다.

### 배포 뒤 1주 확인 (11/22 ~ 11/29)
- **실제 비용**: 설정 탭 "AI 사용·비용"(BL-22, `ai_usage` 표)에서 `ai-report`의 하루 호출 수와 비용을 봅니다.
  - 예상(**추정**): 시험 3건 평균이 1건에 약 $0.006입니다. 하루 1건이면 한 달 약 $0.2입니다. 실제 하루 몇 건인지는 확인 못 함입니다.
  - 기준(제안): 하루 $0.05를 넘으면(예상의 약 8배) Paul에게 알리고 원인을 봅니다.
  - 표의 비용은 정가 환산이고, 실제 청구액은 OpenAI 사용량 화면에서 대표님이 봅니다.
- **사람 확인**: 배포 뒤 처음 나온 리포트 3개(일간 1 · 주간 1 · 월간이나 기분 1)를 읽습니다.
  - 볼 것: 데이터에 없는 내용·숫자, 비율(0.68 같은 값)을 그대로 쓰지 않았는지, 해요체, 길이.
  - 누가: 대표님 본인 리포트라 대표님이 보시거나, 대표님이 허락하면 Theo가 봅니다(개인 기록이라 허락이 먼저입니다).
  - 문제가 있으면 BL 카드로 올립니다. 1주 뒤 Leo가 비용과 확인 결과를 3줄로 Paul에게 보고합니다.
