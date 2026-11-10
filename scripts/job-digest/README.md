# 새 공고 아침 받기 (BL-122, 아이디어 #12)

앱 밖 로컬 스크립트. 공개 채용 보드(Greenhouse·Ashby)를 GET으로 읽기만 합니다. 가입·로그인·키·개인정보 없음, 무료.

- `npm run jobs:digest` → `<홈>/job-digest/digest-날짜.md` 저장 + 표 출력. 본 공고는 `seen.json`에 기록해 다음엔 새 것만.
- `npm run jobs:digest -- --dry-run` → 보기만(아무것도 안 씀)
- 조건은 `config.json` 하나: 회사, 직무 단어, 제외 단어, 지역, 최대 요구 경력, 하루 최대 줄 수(maxRows 15 — 못 보여 준 것은 다음 아침에 이어짐)
- 요구 경력이 적은 공고부터 보여 줍니다. 경력·스폰서는 공고 글에서 문장을 읽은 **추정**입니다. "스폰서 문구 없음"은 해 준다는 뜻이 아니니 지원 전에 직접 물어보세요.
- 아침 자동 실행(켜지 않았음): Windows 작업 스케줄러에서 `node <이 저장소>\scripts\job-digest\index.mjs`를 매일 아침 실행.
- 시험: `npx jest src/__tests__/jobDigest.test.ts` (가짜 공고만, 네트워크 없음)
