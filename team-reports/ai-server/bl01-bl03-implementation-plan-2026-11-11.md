# BL-01·BL-03 구현 계획과 브랜치 초안

Sophie · 2026-11-11 · 기준 `develop 6eaf8152` · PM Paul

대표님 혼자 쓰는 iPhone 13 Pro 앱에서, 허용 계정만 외부 AI·음식 검색 서버를 쓰게 하고 식품 검색 키를 앱 밖으로 옮기는 계획이에요. **이 문서와 브랜치만 준비했어요. 런타임 구현·서버 설정 변경은 하지 않았어요.**

## 현재 근거와 지킬 경계

- `supabase/functions/_shared/aiUsage.ts`: 빈 허용 목록은 허용, 집계 오류·2.5초 지연도 허용이에요. `aiUsageServer.test.ts`가 현행 계약을 명시해요. 이를 바꾸는 일은 단순 설정 변경이 아니라 동작 변경이에요.
- `aiUsageClient.ts`: AI 6개 함수에는 허용 목록을 넘기고 google-token-refresh는 제외해요. `concept-lab/handler.ts`는 status·lookup이 meter보다 먼저 돌아가요. 허용 계정 검사는 유료 경로뿐 아니라 모든 보호 요청 앞에 분리해야 해요.
- `20261108000100_ai_usage.sql`: 사용자·함수·KST 날짜별 atomic claim이고, 동시 요청은 advisory lock으로 묶어요. 상한 행이 없거나 enforce=false면 막지 않아요. 호출 횟수는 사용자당이므로 새 가입 차단·대표님 허용 검사가 먼저예요.
- `src/lib/foodDb.ts`: 앱 extra에서 키를 읽어 공공 API URL에 붙여요. `MealsScreen.tsx:133`은 `searchFood(title)`을 부르고 290줄 부근은 `isFoodDbConfigured`로 검색 버튼을 정해요. `foodFavorites.ts`도 FoodItem 타입을 쓰므로 유지해야 해요.
- 돈·스크린타임·보상 원장·기존 concept-lab 예산은 그대로예요. Google 토큰 갱신을 AI 차단 때문에 끊지 않아요. 실패에 보상을 지어내지 않아요.

## BL-01 · 보호 요청의 순서와 계약

**권장 기본값은 설정이 잘못됐을 때 잠기는 쪽이에요. 대표님 확인 필요:** 현행 BL-22 fail-open 계약을 엄격 차단으로 전환할 범위·시점. 답을 기다리는 동안은 구현 활성화 없이 계획만 준비해요.

1. HTTP 메서드·로그인 토큰 확인 → 인증 서버가 검증한 사용자 확인 → 익명 사용자 거부 → 대표님 허용 목록 확인 → 요청 형식 검사 → 비용 발생 전에 atomic claim → 외부 API 순서예요. OPTIONS는 유료 호출 없이 처리해요.
2. `_shared/aiAccess.ts`(신규 제안)로 계정 검사와 집계를 분리해요. 허용 목록 미설정·빈칸·잘못된 형식은 503, 유효한 목록 밖 계정은 403, 유효하지 않은 로그인은 401이에요. 클라이언트 body의 userId·이메일·역할은 근거로 쓰지 않아요. 오류에 ID·설정값을 넣지 않아요.
3. 엄격 모드에서 claim RPC 실패·timeout·null/깨진 응답·상한 행 누락은 503, 상한 도달은 429예요. **post-call 비용 기록 실패**는 이미 끝난 요청을 다시 호출하지 않고, 내용 없는 실패 지표만 남겨요. 횟수 예약 실패와 비용 기록 실패를 구분해요.
4. 제한 행이 없다는 상태를 성공으로 해석하지 않도록 후속 migration에서 claim 반환 계약을 명확히 해요. 이미 적용된 migration을 고치지 않아요. service_role 전용 실행 권한·RLS·lock을 유지해요.
5. 기존 daily 값·enforce 값은 승인 전 유지해요. 전체 true/false 전환이나 상한 숫자 신설은 하지 않아요. 회상 후보의 daily=1·true는 후보 계약으로 따로 다뤄요. `effort-photo`는 구현을 받으면 검사 목록에 추가해요.
6. 앱은 401 재로그인 안내, 403 이용 불가, 429 오늘 상한, 503 일시 중단을 표시하고 기존 입력을 보존해요. 인증·상한 오류에 자동 재시도하지 않아요. 호출 전 실패와 외부 요청 이후 상태를 구분해 무조건 재호출하지 않아요.

| 변경 위치 | 초안 범위 | 검증 |
|---|---|---|
| `_shared/aiAccess.ts`, aiUsage.ts·aiUsageClient.ts | 계정 검사·strict claim·오류 계약 | 순수 함수 Jest, 타임아웃·목록 오설정·외부 호출 0회 |
| AI 6개 함수·concept-lab handler | 모든 보호 경로에서 인증 후 계정 확인. concept-lab status·lookup 포함 | 함수 handler별 허용/거부, 캐시 경로 우회 없음. 기존 concept 예산·예약 유지 |
| 후속 migration | strict claim 응답과 권한, 기존 함수와 배포 중 호환 | 로컬 SQL 동시 요청 N개 중 daily만큼만 허용, 자기 행 읽기·타 행/클라이언트 쓰기 거부 |
| src/lib 호출부·오류 UI | 403·429·503 안내·입력 보존, recall fallback | 가짜 응답으로 검사. 실기기 별도 |

기존 Google 갱신은 기존 계약을 보존해요. 공통 helper 변경이 Google의 오류 허용 동작까지 바꾸지 않도록 옵션과 테스트를 분리해요.

## BL-03 · 음식 검색 서버 계약

새 함수 이름은 `food-search`를 제안해요. 실제 공공 API 호출 없이 fixture로 만들어요. 서버 키 설정은 대표님만 해요.

| 구간 | 제안 계약 |
|---|---|
| 앱 → 함수 | POST `{query:string}`만. trim 후 빈 문자열·80자 초과는 400(80은 **기술적 초안, 대표님 확인 필요**). userId·url·serviceKey·임의 페이지 파라미터는 받지 않아요 |
| 인증·이용 제한 | BL-01의 로그인·대표님 계정 검사 재사용. 무료 API여도 남용 제한은 서버에서 원자적으로 해요. 일/분당 횟수와 저장 방식은 대표님 확인 필요, 미정이면 운영 제공 보류예요. OpenAI 사용량 표에 AI 비용으로 섞지 않아요 |
| 함수 → 공공 API | 기존 foodDb.ts의 고정 HTTPS 주소·GET·pageNo=1·numOfRows=10. 서버만 서비스 키를 붙여요. URL·헤더·원문 오류는 로그에 남기지 않아요. 리다이렉트로 키가 다른 호스트에 전달되지 않게 막아요 |
| 크기·시간 | 요청/응답 크기 제한과 timeout 필수. 구체 값은 fixture·계약 검사 후 확정해요. 초안은 자동 재시도 없음. 앱 재시도도 사용자 행동으로만 해요 |
| 성공 | 200 `{items:FoodItem[]}`. 타입·필드명·상위 10개·100g 단위·scaleNutrient 계약 유지. 이름 빈 항목 제외. 누락·비정상 영양 값은 null을 제안하며 현행 `num`의 빈값 0 변환과 차이는 별도 테스트·리뷰로 확인해요 |
| 오류 | 401/403/429/503은 보호 계약, 외부 실패 502·timeout 504. 고정된 쉬운 문구만. 빈 검색 결과는 정상 `items:[]`예요 |

`src/lib/foodDb.ts`는 FoodItem·scaleNutrient API를 유지하고 `supabase.functions.invoke('food-search')`로 전환해요. Constants 키 읽기와 직접 공공 API 호출은 제거하는 초안이에요. MealsScreen의 검색 가능 여부는 서버 기능 준비 상태로 정하고, `isFoodDbConfigured`가 더는 키 존재를 확인하지 않게 바꿔요. 직접 입력·즐겨찾기 흐름은 유지해요. 설정 정리는 대표님이 값 없는 변경으로 진행하며 이번 검토에서는 app.json을 열지 않았어요.

**전환 순서:** 가짜 외부 API·로그인으로 서버/앱 검사 → 대표님 서버 전용 설정·배포 → 키 없는 앱 후보 검증 → 대표님 앱 제공 → 옛 앱 영향 확인 후 기존 키 교체 결정이에요. 실패하면 검색을 쉬고 직접 입력을 써요. 키를 다시 앱에 넣는 fallback은 만들지 않아요. 과거 기록·배포물에 남은 값 제거와 키 교체는 별도 대표님 작업이에요.

## 브랜치 초안과 넘길 순서

| 실제 만든 브랜치 | 기준 / 상태 | worktree / 내용 |
|---|---|---|
| `docs/sophie-server-security-20261111` | 6eaf8152에서 문서 작업 | `orca/workspaces/routine/bladderwrack/server-security` / 배포표·학습 글·계획·검사 기록 |
| `feature/sophie-bl01-ai-access-draft` | **6eaf8152, 구현 0** | 아직 checkout하지 않은 로컬 브랜치 / 후속 인증·차단 구현용 |
| `feature/sophie-bl03-food-proxy-draft` | **6eaf8152, 구현 0** | 아직 checkout하지 않은 로컬 브랜치 / 후속 음식 검색 구현용 |

이번 문서 작업용 새 worktree는 `orca/workspaces/routine/bladderwrack/server-security`예요. 두 구현 브랜치는 분기만 했어요. 후속 구현 시 전용 worktree 후보는 `orca/workspaces/routine/bladderwrack/bl01-ai-access-draft`, `bl03-food-proxy-draft`이고 아직 만들지 않았어요. 구현 전 Paul이 최신 통합 상태·BL-96/102 담당과 겹치는 파일을 확인해요. 이번에는 develop·main을 합치거나 다른 담당 브랜치를 수정하지 않아요.

후속 작업은 BL-01 공통 인증·검사 계약 리뷰 → 엄격 차단 결정과 테스트 → BL-03 서버 fixture·앱 전환 → 대표님 설정·배포 순서로 제안해요. 후보 브랜치에 필요한 최신 변경을 통합하는 일은 Paul 조율 뒤 별도 작업이에요.

## 수락 기준과 확인 필요

- BL-01: 무토큰·가짜 토큰·익명·타 계정·빈 목록·설정 오류·상한 도달·RPC 실패/지연/깨진 응답에서 외부 호출 0회. 본인/상한 안이면 정확히 1회. 중복·병렬 호출과 KST 자정 경계, Google 갱신·concept 예산 회귀를 검사해요.
- BL-03: 빈/긴 입력·위조 userId·임의 URL/키 거부, 고정 외부 호스트, 빈 결과·감싼 item·잘못된 응답·timeout·403/429 전달, 음식 직접 입력·즐겨찾기 회귀를 검사해요. 오류 응답·기록에 서비스 키나 외부 URL이 없어야 해요. 최종 배포물에 키가 없는지는 대표님 관리 검증으로 따로 확인해요.
- 로컬 tsc는 Supabase 디렉터리를 제외해요. 따라서 tsc 통과만으로 Edge Function·SQL 배포를 승인하지 않아요. Deno·로컬 DB와 iPhone 13 Pro 검사는 따로 필요해요.
- **대표님 확인 필요:** 엄격 차단 전환 여부, 함수별 상한/enforce, 음식 검색 제한·사용자 안내, BL-102 계약과 담당, 모델 설정, 실제 제공·키 교체 순서예요.

인계 상태는 **설계 리뷰 가능 / 운영 적용 보류**예요. 현재 구현 검증은 [검증 기록](verification-2026-11-11.md)에 있어요.
