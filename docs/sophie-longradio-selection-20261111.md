# Sophie · LongRadio leaf 인계

대상 #8NMEM / #5BE3X / #B4E3M · 기준 develop `4b2af79d322c00f063cbfe24a7704d17bb8859c2`
브랜치 `feature/sophie-longradio-selection-20261111`
tree `C:/Users/SSAFY/orca/workspaces/routine/bladderwrack/longradio-selection`

June 사양: `Desktop/routine-portfolio/team-reports/design/long-radio-20261111-june/SPEC.md`를 읽고 적용했어요. June 1차·Diana 최종 시각 승인과 iPhone 실검은 별도예요.

## 구현 범위

- `LongRadioTranscriptRow.tsx`: 일본어 원문 selectable. 전체 문장 View에는 seek가 없고 별도 ‘여기서 듣기’만 기존 seek를 호출해요. 단어 저장·텍스트 터치는 따라가기를 멈춰요. 현재 문장은 배경+선+텍스트로 구분하고 과거 문장 opacity는 낮추지 않아요.
- `LongRadioWordSheet.tsx`: 원문 범위 선택 또는 직접 입력/붙여넣기 → 저장 전 미리보기 → ‘단어장에 저장’. 중복·빈 뜻·원문 밖 입력·실패·재시도·취소·저장 중·성공 상태를 나눴어요. 원문·회차는 열 때 잡아 두므로 재생 진행으로 바뀌지 않아요.
- `longRadioWordCapture.ts`: RN UTF-16 범위·100자 단어·300자 뜻·원문 포함·NFC 중복을 검사해요. 활성 단어장 전체에서 기존 front/Word가 같으면 막고, 실제 update 안에서 다시 검사해요. `addMyWord`를 그대로 호출해 별도 저장소·학습 판정·보상 정책을 만들지 않아요.
- `LongRadioScreen.tsx`: 소리만/대본 보기, 글자 있는 한손 재생 버튼, 처음/마지막/집중 제한의 이동 버튼 비활성, 스크롤 가능한 긴 큰글자 본문, 선택 중 큰글자 원문 고정, 본문을 덮지 않는 ‘지금 문장으로’를 연결했어요. 원래 소리만 기본과 읽기/한국어 opt-in은 유지해요. 자동 스크롤은 애니메이션 없이 움직여요.

뜻은 **현재 원문의 정확한 단어 + 같은 문장으로 지정된 기존 이야기 단어 목록** 또는 사용자가 직접 입력한 값만 써요. 문장 전체 한국어 번역을 단어 뜻으로 쓰거나 새로운 번역/읽기를 추측하지 않아요. 읽기 데이터가 없으면 칸을 만들지 않아요. 내 단어에는 기존 스키마의 단어·뜻만 저장하고 원문·읽기는 시트의 참고 정보예요.

RN Text에는 문자열 선택 콜백을 추가하지 않았어요. 본문의 native 선택/복사는 `selectable`, 시트 원문은 read-only TextInput의 `onSelectionChange`로 범위를 읽어요. 기기에 따라 범위 전달이 제한되면 빈 단어 입력에서 직접 입력/붙여넣기로 완료할 수 있어요. **iOS 선택 메뉴에 새 액션을 넣었다거나 실제 드래그를 검증했다고 주장하지 않아요.**

신규 AI·API·사전·TTS 호출은 없어요. 저장은 기존 `RoutineProvider.update` 경로를 사용하므로 기존 자동 백업 정책은 그대로예요. ‘서버에 절대 안 간다’는 새 약속을 하지 않아요. 키·로그인·실서버·실제 백업은 열지 않았어요.

## root 통합 시 N2 WIP 보존

본 repo에서 미커밋 diff만 읽었고 가져오거나 덮거나 stash/reset하지 않았어요. **이 브랜치 전체 LongRadioScreen 파일을 본 repo에 복사하면 안 돼요.** 통합은 root가 WIP 보존을 검토한 뒤 해요.

| 본 repo N2 WIP | 이 브랜치와의 관계 / root가 지킬 것 |
|---|---|
| LongRadioBody의 편 선택·active 원문 복원 | 이 브랜치는 해당 로직을 새로 만들거나 옮기지 않았어요. 본 repo WIP를 그대로 보존해요 |
| Preview onChoose·unit·길이 표시 | 이 브랜치에서 수정하지 않은 영역이에요. 덮지 않아요 |
| Controls의 unit·이전/다음 구간 라벨 | 이 브랜치의 버튼 라벨/크기/비활성 개선과 겹쳐요. N2 unit 표시는 유지하고 새 레이아웃만 적용해요 |
| Player의 unit·N2 큰 글자·읽기 데이터 조건 | 신규 Row 연결과 겹쳐요. 원문은 선택된 program.sentences를 그대로 쓰고 Row의 unit prop에 N2 unit을 넘겨요. 큰 구간도 스크롤하며 현재 재생 큐 식별은 WIP 로직을 유지해요 |
| longRadioScreen.test.ts의 N2 편 선택 검사 | 이 브랜치의 기존 mock/라벨 수정·새 선택 보존 검사와 수동 통합해요. N2 시험을 삭제하거나 이 브랜치의 기본 ep01 전제로 치환하지 않아요 |

신규 Row는 `unit?:string`을 받아 구간에도 쓸 수 있어요. WIP `src/lib/longRadio.ts`, `assets/radio/longRadioAudio.ts`, N2 JSON/오디오/퀴즈를 이 커밋에 포함하지 않아요.

착수 시 본 repo SHA256:

```text
LongRadioScreen.tsx 29635c7de27a51af3ef7858db21d624109408a007cfa194460551ba67369e8f5
src/lib/longRadio.ts 043e480e3bfc157a5c216fb671ad5e8f482ecaac7fe849cc47ff9ad2d0d84efa
assets/radio/longRadioAudio.ts 9c2e46a55ca3d603e9f9d2468b0207e7a02d1a827ae3f1aa58b3881cc82c29e9
```

## 소유 경계와 검증

CommuteRadio·공통 audiofocus·longRadioPlayer·진도 저장·RoutineProvider·myWords·nav root·캐릭터는 수정하지 않아요. 기존 API 호출만 유지해요. 오디오 담당과 합의가 필요한 새 오디오 동작은 추가하지 않았어요.

RED `a6b70f43`: 신규 leaf 모듈 부재로 tsc 3개 import 오류·Jest 2 suite 실패를 직접 읽고 커밋했어요. GREEN: tsc exit 0, 관련 **5 suite·46/46 통과**, 신규 leaf 3개 coverage 문장 96%·분기 88.13%·함수 96%·줄 97.72%예요. 시트 단독 분기는 75%로 남아 있으며 이 숫자를 전체 권한/실기 검증으로 쓰지 않아요. 최초 coverage 실행은 첫 시트 렌더 30초 초과로 45/46이었고 기존 warmRender 절차를 적용한 뒤 재실행에서 모두 통과했어요. 화면/오디오 전체 테스트 실행 시간은 공유 장비에서 약 153초였으며 앱 성능 측정치가 아니에요.

웹은 이 tree의 `http://localhost:8167/?priorityDemo=1`에서 가짜 데이터만 사용했어요. 외부 HTTP 요청은 브라우저 route에서 차단했고 실제 계정은 쓰지 않았어요. 라이트·다크 390×844에서 원문 선택 시트→빈 뜻 확인→직접 입력→미리보기→단어 1개 저장을 실행했어요. 844×390 가로와 웹 글자 1.6배는 시트 버튼의 스크롤 접근을 검사한 근거이며 iOS 글자 배율/키보드 검사와 달라요. 초기 helper의 온보딩 overlay/아이콘 포함 접근성 이름 탐색 실패는 helper에서 수정했고 앱의 입력 경계를 우회하지 않았어요. 최종 웹 result.json과 PNG는 `Desktop/routine-portfolio/team-reports/review/sophie-longradio-selection-20261111/web/`에 전달해요.

재실행(이 tree, 패키지 설치/유료 호출 없음):

```powershell
npm.cmd run typecheck
npm.cmd test -- --runInBand --watchman=false --watch=false --testTimeout=30000 --runTestsByPath src/__tests__/longRadioScreen.test.ts src/__tests__/longRadioWordCapture.test.ts src/__tests__/longRadioWordSheet.test.tsx src/__tests__/longRadioPlayer.test.ts src/__tests__/myWords.test.ts
```

API 근거: [React Native 0.81 Text의 selectable](https://reactnative.dev/docs/0.81/text#selectable), [TextInput 선택 범위](https://reactnative.dev/docs/0.81/textinput#onselectionchange), [Expo SDK54 고정 원문](https://raw.githubusercontent.com/expo/expo/sdk-54/docs/pages/versions/v54.0.0/sdk/av.mdx)을 읽었어요. 네이티브 의존성·오디오 API 변경은 없어요.

현재 브랜치는 N2 오디오를 포함하지 않아요. 가짜 N2 모양의 원문으로 선택 검사를 해도 실제 N2 재생·본 repo WIP 통합 검증을 대신하지 않아요. 돈·스크린타임 정책은 바꾸지 않았고 기기 설치/빌드/배포/merge/push는 하지 않았어요.

대표님 확인 필요: iPhone 13 Pro의 원문 드래그·키보드·VoiceOver·가로/큰 글자 조작, root WIP 통합 뒤 실제 N2 원문과 재생 큐의 일치예요. June→Diana 시각 검수와 저장 경계 교차리뷰 전 통합하지 않아요.
