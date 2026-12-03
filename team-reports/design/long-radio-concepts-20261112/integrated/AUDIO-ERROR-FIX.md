# 재생 오류 잔류 · 좁은 후속

2026-11-12 · 통합 HTML 원시파일 SHA256 **e39a15bde306b89ff2529eac37c91b4ea20727bd726a3ccacdf66625e98bde9a**.

root의 c80748 실재현은 다음→이전 빠른 전환에서 이전 clip2의 play promise가 pause()로 AbortError를 내고, 현재 clip1이 성공했는데도 이전 catch가 오류 문구를 남기는 경우였어요. 그 제공 JSON을 직접 읽었어요.

수정은 playAudio/setSource의 요청세대·요청소스 guard, 의도된 AbortError 무시, 현재 재시도 성공/실제 playing 시 오류 비우기, media.error가 실제 남아 있을 때만 onerror 표시예요. 아이콘/state는 계속 현재 Audio.paused에서 읽어요. 쉐도잉의 의도적 pause, 단일Audio, ended/하단구간/5화면/스타일/보상은 유지해요. 기존 a 초안은 수정하지 않았어요.

실제 함수로 구동한 집중 비브라우저 재현4건 PASS: 늦은 abort/이전소스실패가 현재재생을 오염시키지 않음, 현재 진짜실패는 표시, 성공한 재시도는 오류 비움, 쉐도잉식 의도적 pause는 paused 유지/가짜오류0. node 문법 PASS·Audio1을 확인했어요. 추가headless/Metro/서버/광범위검사/앱코드/빌드는 없어요. CPU 반납상태예요.

현재 브라우저 실물 PASS는 아직 아니에요. root가 지정한 **오류 정상 재시도 회복 + player/shadowing 현재2PNG**만 확인해요. 실기/마이크/원장/보상지급 검증으로 확대하지 않아요.
