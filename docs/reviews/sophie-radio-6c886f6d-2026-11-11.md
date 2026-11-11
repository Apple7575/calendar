# Sophie · Vera 라디오 보안 리뷰

2026-11-11 · 대상 **6c886f6dc535ba0a54b37edbd8198d61a63f351c**
리뷰 브랜치 `review/sophie-radio-6c886f6d` · PM Paul

**판정: 현재 번들/준비 중 UI 범위에서 보안 merge blocker는 찾지 못했어요. 실제 다운로드 연결은 아래 R1~R3를 해결하기 전 보류해요.** 호출부에 없는 공격 경로를 현재 노출된 취약점이라고 보고하지 않아요.

## 가짜 입력으로 확인한 연결 전 blocker

| ID / 우선순위 | 위치·재현 결과 | 수정 후 수락 조건 |
|---|---|---|
| R1 / P2 · 가짜 호스트 판정 | `src/lib/longRadioDownload.ts:8`은 문자열 prefix로 radio.invalid를 막아요. mock=false와 정상 bytes/hash를 주면 `https://RADIO.INVALID/...`, `https://radio.invalid:443/...`, `https://radio.invalid?episode=ep02`, `https://fake@radio.invalid/...` **4가지 모두 transport 1회·ready**예요. URL로 해석한 hostname은 모두 radio.invalid예요 | URL을 파싱·정규화하고 승인 호스트/스킴/포트, userinfo 없음 등을 검사해요. placeholder 호스트는 표기 변형과 관계없이 transport 0회여야 해요. 실호스트 승인 전에는 mock=true를 유지해요 |
| R2 / P2 · ready 경로 신뢰 | 같은 파일 11줄은 file:// 시작만 검사해요. 가짜 transport가 bytes/hash를 맞춰 반환하면 `file:///outside/private.m4a`, `file:///radio/../private.m4a`, `file://other-host/private.m4a` **모두 ready**예요 | 실제 transport가 소유한 편/버전별 디렉터리 안의 검증 파일만 게시해야 해요. canonical 경로·authority·임시파일/최종파일 경계·실제 해시 계산과 atomic 게시를 검사해요. 이 함수는 현재 파일을 읽거나 쓰지 않으므로 **임의 파일 읽기/덮어쓰기를 재현한 것은 아니에요** |
| R3 / P2 · 크기 계약 | 같은 파일 9줄의 bytes<=0 검사에 **Infinity·1.5**가 통과하고, transport가 같은 값을 돌려주면 ready예요 | 양의 safe integer와 승인된 최대 byte 수를 검사하고, 다운로드 중 실제 누적 byte 제한도 두어요. 숫자만 맞춰 돌려주는 가짜 transport는 실제 파일 무결성 증거가 아니에요 |

이 셋은 현재 화면에서 악성 manifest를 받아 발생하는 문제가 아니에요. **미래 다운로드 계약을 실 transport에 연결할 때의 검증 누락**이에요. metadata는 신뢰된 transport가 실제 파일에서 계산한다는 기존 문서 계약이 있지만, 그 transport 구현은 아직 없어요. 수락 검사는 구현을 받은 뒤 다시 해야 해요.

## 현재 호출·인증·경로 경계

- `radioDownloadPlan()`은 항상 mock=true이고 episodeId를 encodeURIComponent해 가짜 주소를 만들어요. ep02뿐 아니라 `../../private`, 쿼리처럼 생긴 ID, URL처럼 생긴 ID를 넣어도 **unavailable·transport 0회**예요.
- downloadEpisode를 참조하는 src 경로는 구현 자체와 테스트뿐이에요. `LongRadioScreen.tsx:23,67`은 번들 resolver를 사용하고 pending 편 시작을 막아요. `longRadioPlayer.ts:167`은 문자열 audio 키로 번들 map을 조회하며, 그 문자열을 파일 경로/URL로 직접 열지 않아요. LONG_RADIO_FAKE=false, extraPrograms=[]예요.
- 따라서 **현재 외부 다운로드 인증 경계는 미구현·미연결**이에요. 로그인 없이 원격 개인 음원을 가져온다고 판정할 근거는 없어요. 실제 공개/비공개 호스팅 정책은 대표님 확인 필요이고, 비공개라면 사용자 권한·짧은 유효기간·허용 origin 이외 인증 전달 금지·redirect 재검증을 구현한 후 검수해요. 키·로그인·실서버는 보지 않았어요.
- `scripts/import-radio-episodes.cjs:5~8`의 ID/audio 규칙은 경로 이탈을 막아요. `../private`, `ep02/../../private`, https://, file://, 역슬래시, `%2e%2e` 등 **6가지 audio 입력 모두 거부**를 확인했어요. convert만 실행해 파일 가져오기/출력은 하지 않았어요.
- 기존 시험은 중복 ID·없는 firstSentence·손상 bookmark·저장 실패·준비 중 편·문장 재생을 확인해요. bookmark는 위치 숫자·완료 여부만 AsyncStorage에 별도 저장하며 인증 토큰·음원 URL은 저장하지 않아요.

## 검사 증거

tsc exit 0, 관련 Jest **6파일 51/51 통과**예요. 기존 37개와 새 보안 probe **14개**예요. 화면 파일은 76초, 전체는 약 87초 걸렸고 실패·경고 출력은 없었어요. 장비 부하에 따른 속도를 실기기 성능 근거로 쓰지 않아요.

`src/__tests__/sophieRadioSecurityProbe.test.ts`의 **GAP PASS는 허점 재현 성공이지 보안 승인 통과가 아니에요.** transport는 메모리 객체를 반환할 뿐이며 HTTP·디스크 다운로드·파일 접근·삭제를 하지 않아요.

```powershell
$env:EXPO_NO_DOTENV='1'
npm.cmd run typecheck
npm.cmd test -- --runInBand --watchman=false --watch=false --testTimeout=30000 --runTestsByPath src/__tests__/longRadioPlayer.test.ts src/__tests__/longRadioScreen.test.ts src/__tests__/longRadio.test.ts src/__tests__/longRadioLibrary.test.ts src/__tests__/longRadioDownload.test.ts src/__tests__/sophieRadioSecurityProbe.test.ts
```

원본 런타임과 기존 준비문서는 수정하지 않았어요. 별도 worktree에 기존 node_modules를 가리키는 junction을 사용했어요. **못 본 것:** 실파일 경로/해시·실제 redirect·호스팅 권한·다운로드 취소/용량 부족·iPhone 13 Pro예요. 네이티브 재생/파일 무결성을 통과라고 하지 않아요.

**대표님 확인 필요:** 실제 호스팅의 공개/비공개 정책과 다운로드 연결 시점이에요. 현재 mock·pending을 유지하는 범위에서 review-ready예요. 준비표 확장이나 후속 구현은 하지 않고 Paul의 다음 배정을 기다려요.
