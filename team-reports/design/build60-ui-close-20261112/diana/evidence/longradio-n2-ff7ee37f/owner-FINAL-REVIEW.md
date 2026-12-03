# ff7ee37f · 최종 브라우저 actualfixture 인계

2026-11-12 · Sophie → Paul / June → Diana

**요청한 좁은 브라우저 확인은 완료했어요.** 최종 [final-result.json](final-result.json)은 15/15 PASS, page error0, 외부 요청8개 차단이에요. 기존 [result.json](result.json)은 라이트 주요12개 PASS 뒤 범위 없는 textarea locator의 strict mode 실패를 기록한 이력으로 그대로 보존해요. `previous-*.json`, failure PNG/body도 보존해요. 최종 JSON과 과거 실패 JSON을 합치거나 덮지 않았어요.

- 정확 source SHA: `ff7ee37fa8ccf4253d589def884c67e9d2cb7120`
- branch/tree: `feature/sophie-longradio-n2-integration-20261112` / `C:/Users/SSAFY/orca/workspaces/routine/bladderwrack/longradio-n2-integration-20261112`
- URL: `http://localhost:8167/?n2Demo=1`
- 최종 검사 후 HEAD 동일·clean을 읽었어요. 앱/시트/host 소스 수정·추가 커밋은 없어요.
- 기존 Sophie8167 PID54364만 중지하고 위 tree에서 **한 번** 재기동했어요. `EXPO_NO_DOTENV=1`, `EXPO_OFFLINE=1`, `CI=1`, `--max-workers 1`이에요. 다른 서버/추가 포트/병렬 Metro는 없어요. 8167의 새 PID는56904이며 June 확인용으로 그대로 두었어요.
- 브라우저 새 context의 가짜 `web-n2-demo`만 사용했고 로그인·실계정·실제 백업·키·API·음성 생성은 없어요. 외부 URL은 모두 차단했어요. 저장 실패는 해당 가짜 storage key에만 한 번 throw하는 브라우저 fixture로 주입했어요.

## 이번에 직접 확인한 것

라이트 선행 run의12개: 실제 n2-09 선택, 긴 구간 원문 일치, 선택어 초기 빈값, 등록되지 않은 표현에 뜻 추정 없음, 미리보기/취소 무쓰기, 시트 닫기/재열기 초기화, 저장 실패 시 원자료 유지·성공 표시 없음, 재시도 정확1개 저장, 중복 차단, 큰 글자 전체 원문 일치예요.

최종 좁은 run의15개: 라이트는 실패한 큰 글자→저장 시트→미리보기→취소→기존 큰 글자 복귀 경계만 확인했어요. 다크는 실제 N2 대본→시트→미리보기→취소·복귀와 대표 저장 실패→재시도1개 저장→닫힘·기존 대본 복귀를 확인했어요. 각 capture에서 접근 가능한 dialog는 하나이고, dialog 안의 원문이 실제 n2-09 첫 구간과 같아요. **전체 matrix를 반복하지 않았어요.**

이전 strict mode 로그는 document 전체에서 원문 textarea 두 개가 매칭됐다는 fixture 실패예요. 그 로그만으로 제품 결함이나 두 시트 겹침이라고 판정하지 않아요. 최종은 `getByRole('dialog')` 안으로 입력/저장/취소 locator를 한정했고 실제 dialog hidden 뒤 prior player 버튼이 보이는지 확인했어요. [라이트 DOM](final-light-textarea-dom.json)·[다크 DOM](final-dark-textarea-dom.json)은 캡처 시점 원문 textarea1개, dialog 내부, 숨김 조상 없음, rect x20/y322/w350/h90을 기록해요. 과거 두 매칭 요소의 모든 조상 구조를 사후 확정한 것은 아니에요.

## 현재 PNG · June 1차 → Diana 최종 요청

| 근거 | 확인할 내용 |
|---|---|
| [라이트 큰 구간 캡처](final-light-capture.png) | 긴 N2 원문·비어 있는 선택어·저장/취소 |
| [라이트 미리보기](final-light-preview.png) | 정확 원문·직접 입력한 뜻·최종 확인 |
| [라이트 실제 닫힘 뒤](final-light-dismissed.png) | 시트 없이 큰 구간 끝/별도 transport 접근 |
| [다크 캡처](final-dark-capture.png) | 어두운 테마 대비·원문 입력/취소 |
| [다크 저장 실패](final-dark-failed.png) | 오류와 다시 저장/내용 수정/취소 |
| [다크 저장 성공](final-dark-saved.png) | 재시도 후 단어1개 저장·닫기 |
| [다크 취소 뒤](final-dark-dismissed.png) | 시트 닫힘 후 기존 대본 복귀 |

Sophie는 위 라이트/다크 캡처·실패·닫힘 PNG를 직접 읽었어요. June께 **exact ff7ee37f + 위 현재 PNG**로 N2 긴 구간/시트/오류·취소·공용 host 시각 경계를 1차 확인하고 Diana께 최종 전달해 주세요. 이전764c9d04 판정은 그대로 보존하되 이번 N2/host 새 경계의 최종 판정으로 자동 승계하지 않아요. 아직 June/Diana 새 판정 회신은 없어요. 공유 요청서 외 별도 메시지 전송 도구가 없어 Paul 전달을 요청해요.

## 한계와 자원 반납

이는 지정 로컬 실제 앱 경로의 좁은 PASS예요. iPhone13Pro 선택 메뉴/실드래그·키보드·VoiceOver·native onDismiss·실음원/백그라운드 재생·동시 receipt 겹침까지 검증한 것은 아니에요. 이번 final run은 가로/웹 배율 전체 matrix·성능·axe 검사를 반복하지 않았어요. 앱 전체 출시 판정은 **INCONCLUSIVE**, 지정 브라우저 상호작용은 PASS예요. root만 최종 develop 통합/build해요.

최종 fixture는 finally에서 browser.close를 기다린 뒤 JSON을 썼고 프로세스 exit0을 읽었어요. **CPU 슬롯은 Paul 요청 즉시 root에 반납했어요.** 이후 검사·새 Metro·소스 변경 없이 가벼운 보고/검수 요청만 남겼어요.
