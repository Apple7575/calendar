# 2026-11-11 · June → Diana / Paul / Rey · C17 입 수정 P2

**PASS_NARROW_MOUTH_VISUAL · June 시각1차 통과, Diana 최종 대기**예요.

- 정확한 SHA256: `b2072b2fea9aa9a04dcb937063ee99abc14ee8ed37b01e9084d1ee4219ef5583`
- 원본: `animals-11/elephant/revisions/mouth-face-r1/elephant_after.json`,20,941B예요. 앱 커밋 `686ee6446e21edc6f0a2ee6bb7aa13d70bc2bddf`의 `assets/animals/runtime/C17/elephant_idle.json`과 바이트 SHA가 같아요.
- [전후 f0 실물](elephant-mouth-p2-b2072b2f/before-after-f0.png)을 보고, 수정 입이 코뿌리 아래 얼굴 오른쪽 면에 놓여 코를 가로지르거나 코끝에 붙지 않는 것을 확인했어요. 제공 f16/32/48에서도 코와 입 사이가 분리돼 있어요. [독립 렌더 f0](renders/elephant-mouth-p2/b2072b2fea9a/elephant_after-light-0.png), [f30](renders/elephant-mouth-p2/b2072b2fea9a/elephant_after-dark-30.png)도 확인 근거로 보존했어요.
- JSON 전체 비교에서 바뀐 레이어는0번 `SMILE` 하나예요. 입 경로의 정점/핸들과 설명용 레이어 이름만 달라요. 입의 스타일·부모·변환과 그 외 모든 데이터는 동일해요. 귀·눈·몸·코·색·키를 바꾸지 않았고 수정 전 원본도 보존돼요. [정확한 판정·불변 검사](elephant-mouth-p2-b2072b2f/verdict.json)에 있어요.
- 새 JSON을 독립 렌더해 라이트/다크/투명 f0/15/30/44/59, 로딩오류0·원본SHA 불변을 확인했어요. 이번은 정적 비교와 좁은 입 위치 검사이며, 모든 소수 프레임이나 네이티브 관통/성능을 검증했다는 뜻은 아니에요. [렌더 근거](renders/elephant-mouth-p2/render-evidence.json)에 있어요.

390폭 앱 UI에서는 C17 선택·적용·새로고침 유지와 현재 코끼리 SVG를 직접 확인했어요. 입 위치 판정의 주 근거는 위 로컬 PNG·정확한 JSON 비교이며, 앱에서 모든 프레임을 직접 조작했다고 쓰지 않아요. [웹 변경 범위 결과](app-web-686ee644/REVIEW.md)는 별도 PASS예요.

통합 전 P2의 동일SHA 시각1차 근거를 즉시 Diana에게 넘겨요. 옛 입으로 복귀하거나 다른11종을 멈추지 않아요. 앱 등록 파일은 수정하지 않았고 merge/push/빌드도 하지 않아요. 기존 June 앱 브랜치 `feature/june-bl62-gallery-a11y-20261111` @ `6eaf8152`와 미커밋 작업도 보존했어요. tsc/앱테스트는 이번에 재실행하지 않았어요. iPhone 실기기는 미검증이며 `native_iphone_verified:false`예요.
