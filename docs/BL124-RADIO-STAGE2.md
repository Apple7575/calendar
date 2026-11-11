# BL-124 일본어 긴 라디오 2단계

기준: develop 6eaf8152. 작업: feature/vera-radio-stage2-bl124 / driftfish/radio-stage2.

사용자 흐름은 이야기 고르기 → 듣기 전 단어 보기 → 처음부터 듣기 또는 이어 듣기예요. ep01은 기존 번들 음성을 사용해요. ep02·ep03은 실제 대본·음성이 없어서 준비 중으로만 보여요. 글/큰 글자/집중 중 차단은 유지해요.

## 저장 계약

`routine.long-radio.library.v1` AsyncStorage에 `{version:1, entries:{ep01:{sentence,positionMs,completed}}}`를 저장해요. 학습 데이터·보상·돈·스크린타임·백업 스키마는 수정하지 않아요. 이 기기 전용이며 백업/다른 기기 복구는 이번 범위 밖이에요.

문장 시작, 5초 간격, 일시정지·종료 시 저장해요. 강제 종료하면 최대 약 5초 전 위치일 수 있어요. 재시작 시 문장과 문장 안 ms를 함께 복원해요. 비동기 쓰기는 직렬화하고 성공 후에만 메모리 상태를 갱신해요. 손상된 저장은 빈 진도로 열고 쓰기 실패는 화면에 알려요. 다 들음은 마지막 문장이 실제 종료됐고 해당 실행에 음성 누락·오류·문장 이동이 없을 때 기록해요. 완료 표시는 재청취해도 유지해요. 이어 듣기 이전 구간은 저장된 위치까지 들었다고 간주해요. 엄격한 전체 구간 청취 증명은 하지 않아요.

## Haruka 대본 연결

지정된 `team-reports/assets/japanese-radio/`는 작업 시작 시 없었어요. 기존 `assets/radio/ep01Script.ts`가 해당 폴더의 ep01.json에서 생성됐다는 주석과 `id/title/titleKo/level/words/sentences` 필드를 근거로 어댑터를 만들었어요. 실제 ep02+ 스키마는 도착 후 대조해야 해요.

별도 ep02+ 폴더를 대상으로 다음을 실행해요. ep01은 기존 파일 그대로 보존해요.

```powershell
node scripts/import-radio-episodes.cjs <ep02이후_JSON_폴더> assets/radio/extraPrograms.json
npm.cmd run typecheck
npm.cmd test -- --runInBand src/__tests__/longRadioDownload.test.ts src/__tests__/longRadioScreen.test.ts
```

중복 편/문장 ID, 빈 문장, 없는 firstSentence, 경로 이탈 audio 키를 거절해요. 검사 전체가 성공한 뒤에만 JSON을 써요. 가져온 편은 pending:true로 잠그고 음성 resolver 연결 검증 후에만 해제해요. extraPrograms는 현재 빈 목록이며 새 대본을 꾸며 넣지 않았어요. 음성 준비 전 대본을 들을 수 있는 편으로 노출하지 말고, 실제 파일 resolver 연결까지 함께 검증해야 해요.

## 30분 편의 앱 번들 밖 음원 구조

`longRadioDownload.ts`는 배포용 서버 구현이 아닌 내려받기 계약과 가짜 transport 시험이에요. `radioDownloadPlan(ep02)`는 1800초, `https://radio.invalid/ep02/v1/audio.m4a`, mock:true예요. 가짜 주소는 transport를 호출하기 전에 차단해요. 앱에서 실제 요청·내려받기는 하지 않아요.

향후 서버 manifest는 episode ID, immutable content version, HTTPS URL, byte 수, SHA-256, 길이, 문장별 start/end ms를 제공해야 해요. 단일 30분 파일을 문장별로 재생하려면 이 시간표와 종료 경계 처리도 필요해요. 현재 문장 파일 플레이어에 단일 긴 파일을 그대로 꽂으면 안 돼요.

transport는 임시 파일에 내려받아 byte 수와 SHA-256을 실제 파일로 계산한 뒤 결과를 반환하는 어댑터예요. 검증이 일치한 file:// URI만 ready가 되고, 불일치/오프라인/예외는 failed예요. 테스트는 metadata를 반환하는 가짜 transport를 사용하며 실제 SHA 계산·디스크·네트워크는 검증하지 않아요. 실제 구현 때는 검증 후 원자적 rename, 편/버전별 저장 경로, 취소·재시도·용량 부족·앱 종료 복구, 삭제 UX, 저장 용량 제한을 별도 구현해야 해요. 현재 의존성/권한/서버를 추가하지 않았어요.

## 검증과 경계

새 저장 모듈을 참조한 테스트가 모듈 없음으로 RED였고 초기 tsc도 같은 오류를 냈어요. 저장·내려받기 기본 5개 테스트는 GREEN이었어요. 최종 tsc/통합 테스트 결과는 Vera codex-reports에 기록해요. 브라우저 렌더링·iPhone 13 Pro·화면 잠금·전화/Siri 중단·실제 30분 다운로드는 확인하지 않았어요. Jest 화면 시험은 네이티브 검증이 아니에요.

대표님 확인 필요: 앱 밖=앱 번들 밖 해석, 실제 호스팅/보관 용량·Wi-Fi 한정 여부·대본 버전 변경 시 진도 무효화 정책, Haruka 실제 JSON 및 음원 연결. 안전한 기본값은 서버 미연결·실제 다운로드 불가·기기 전용 진도예요.

최종 검증: 관련 5파일 37/37 PASS예요. 저장·내려받기 신규 모듈 coverage는 statements 98.18%, branches 97.67%, functions 94.73%, lines 100%예요. 초기 실패는 32/37 PASS였고 mock 내보내기 호환·ep01 전제·첫 렌더 lazy 컴포넌트 워밍을 수정한 뒤 모두 통과했어요. 공유 Windows 장비에서 첫 렌더 지연이 실제로 관측되어 최종 실행 명령에만 --testTimeout=30000을 사용했어요. 저장·화면·진도·누락 음성·문장 이동·가짜 주소 무호출·JSON 연결 검사까지 포함해요. 실제 서버/디스크 다운로드/네이티브 기기는 검증 범위 밖이에요.

실행한 최종 통합 명령:
```powershell
npm.cmd test -- --runInBand --watchman=false --testTimeout=30000 --runTestsByPath src/__tests__/longRadioPlayer.test.ts src/__tests__/longRadioScreen.test.ts src/__tests__/longRadio.test.ts src/__tests__/longRadioLibrary.test.ts src/__tests__/longRadioDownload.test.ts --coverage --collectCoverageFrom=src/lib/longRadioLibrary.ts --collectCoverageFrom=src/lib/longRadioDownload.ts --coverageDirectory=C:/Users/SSAFY/orca/workspaces/routine/driftfish/radio-stage2-evidence/coverage
```

별도 build/lint 스크립트는 없어서 실행하지 않았어요. 유료 EAS·배포·merge·push는 하지 않았어요. `git diff --check`를 확인했고 변경 파일에서 키/로그를 추가하지 않았어요. Expo SDK 54 문서 확인은 https://docs.expo.dev/versions/v54.0.0/sdk/av/ 를 사용했고 SDK/네이티브 의존성은 변경하지 않았어요.
