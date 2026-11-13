# RADIO-STT-EPOCH P2 · radio owner 종료 drain

2026-11-12 · 기준553398의 실제 무ID 전역 bus 경합을 수정했어요. 이전31 PASS와 다른 UI/오디오/번역 기능을 전체 반려하지 않아요.

설치 iOS 모듈은 abort를 Task로 처리하고 reset의 task=nil 뒤 error/end가 JS에 늦게 올 수 있어요. 따라서 inactive 단독 확인이나 old callback epoch만으로 새 세션을 열지 않아요. radio session은 module별 shared lease 하나를 사용하고 end 이벤트+inactive 확인까지 원래 listeners/owner를 유지해요. A가 정리 중이면 빠른 B 시도는 안내 후 거절하고 B listener/native start를 만들지 않아요. timeout은 owner를 격리해 fail closed해요.

start도 native start 이벤트와 recognizing 확인 뒤에만 true예요. permission 중 native start 전 취소는 abort/drain을 만들지 않고, start Task 중 취소는 실제 start ack 전 abort를 앞질러 보내지 않아요. 전역 error만으로 abort하지 않으며 stop→cancel은 terminal Task를 중복 발행하지 않아요. UI는 cancel/finish drain을 기다리고 종료 확인 전 TTS/새 STT/완료 표시로 넘어가지 않아요. owner가 다른 늦은 UI callback도 무시해요.

root 승인 범위2파일만 회사 mutex runner로 실행했어요. probe exit0, `radioShadowSpeech.test.ts`8개(현재 전역 Map/Set bus의 늦은 A error/end 포함) 및 `radioShadowing.test.tsx` 기존영향3개, **2 suites/11 PASS**예요. 이어 runner typecheck1회 exit0을 읽었어요. busy75/반복실행/전체suite/Metro/렌더/설치 없음이에요. 이번 후보 첫 실행은 GREEN이고 별도 사전 RED 실행 근거는 없어요. 원본553398의 source 지적과 검사 이력은 보고서에 보존해요.

원문/375번역·Leo 엔진·기존 stt/tts·Provider/원장보상·native 모듈/의존성은 수정하지 않았어요. 실제 발화/발음 평가와 #91 지급은 여전히 미구현 후속이에요. native에는 sessionId가 없어 미협조 외부 코드가 실행 중 강제로 인식을 바꾸는 전역 정책까지 해결하지는 않아요. 실제 iPhone event timing/권한·마이크 종료 검증과 독립 source 재확인은 별도예요. root만 최종 통합/build해요.
