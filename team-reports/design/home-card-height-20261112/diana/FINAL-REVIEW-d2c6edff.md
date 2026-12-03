# T4CHL 홈 카드 높이 · Diana 최종 · 2026-11-12

**PASS_STATIC_CURRENT_HOME_HEIGHT_SCOPE**

정확 SHA `d2c6edff367c0bb6a1f511980968e4963ca800ab`, `feature/paul-home-card-height-20261112`에 한정해요. owner tree HEAD 일치·clean을 직접 확인했고 June 같은 SHA 1차 PASS 뒤 판정했어요. 제품/앱 소스는 수정하지 않았어요.

## 직접 확인

회사 design/home-card-height-20261112의 REVIEW-HANDOFF.md·evidence.json, June review/build60-ui-final-20261112/june/home-height-d2c6edff/REVIEW.md·SOURCE-LINK-READ.json을 읽었어요. before/after commute/recommend/priority 각2장, after-large-top/action/commute 3장 총9 PNG를 직접 봤어요. 현재 PNG9/9 manifest SHA, after source11/11 캡처 SHA, 줄바꿈 정규화 후 정확 commit 내용11/11 일치를 독립 확인했어요.

- 일반/추천: 제목·짧은 안내·녹색 CTA와 게이지가 겹치지 않고 읽혀요. 추천 CTA와 캐릭터, 개별 책갈피색·오목 접합을 보존했어요. 대표 전후 화면의 불필요 본문 공간 감소를 수용해요.
- 일반12탭 483.328125px·추천482.6875px(차0.640625px), 우선과제682.6875px는 작성자 DOM 측정이에요. Diana가 12탭을 직접 조작하거나 새로 측정한 값이 아니에요. 우선과제의 더 큰 높이는 조건칩·준비물·다른 공부를 포함한 기능 차이로 수용해요.
- 큰글자1.6 대역: 장문은 자연스럽게 아래로 이어지고 제공된 스크롤 후 장면에 문장 끝·조건·게이지·‘딱 2분만 시작’ CTA가 보여요. 통근 CTA도 여러 줄로 커지며 글자가 잘리지 않아요. 전부 한 화면에 맞추기 위한 고정높이나 말줄임 수정은 요청하지 않아요.
- 제공 이미지에서 주 버튼·보조 조작부를 가리는 새로운 겹침은 관측하지 못했어요. 일부 좁은 책갈피 라벨/보조 텍스트의 여러 줄 표시는 제공된 큰글자 대역 범위로 수용해요.

## 승인 경계

실제 RN 카드 하위트리와 기존8359 graph, 합성 Routine/계정/기록 대역의 제공 화면 범위예요. 큰글자는 RNText/useWindowDimensions 1.6 대역이며 native DynamicType 검증이 아니에요. 전체 RootNavigator·실제 iPhone13Pro·VoiceOver·키보드·실제 CTA callback·돈/원장·추천 알고리즘 검증은 포함하지 않아요.

작성자의 기존6 tests PASS/tsc0·32비교·큰글자 CTA 접근 근거는 재사용했어요. evidence의 측정/스크롤 errors=[]를 읽었지만 Diana의 실행 PASS로 바꾸지 않아요. 새 브라우저·렌더·서버·tests·CPU 사용0, merge/push/build0이에요.

대표님 확인 필요: 사용자 웹 확인/실기는 별도이며 새 정책 결정 질문은 없어요. 다른 업무를 ‘전부 끝’으로 표시하지 않아요. Diana 문서 브랜치 design/diana-concepts-20261111, 새 커밋 없음.
