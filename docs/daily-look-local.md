# 얼굴·착샷 로컬 기록

`feature/grace-daily-look-20261112`, 기준 develop `2227a29e959a6aee219d0df516001b91336b02dc`예요.

## 연결과 경계

설정 → 얼굴·착샷 찍기 → 얼굴 → 착샷 → 정확바이트 중복 확인 → 두 장 저장 흐름이에요. 다시 찍기·취소는 저장 전 촬영분에만 적용해요. 하루는 기존 `routineDay`의 기기 로컬 새벽 4시 기준이고 촬영 ISO 시각과 따로 표시해요. 저장된 하루 기록은 교체하지 않아요.

`DailyLookScreen.tsx`의 `DAILY_LOOK_SOURCE_REVIEW.state`는 **approved**예요. Ada가 2026-11-12 정확 소스 fb88ff2b의 gate 한 줄 변경을 승인했어요. 기존 useMemo 경계는 pending 또는 미준비 owner에서 생성0, approved이며 준비된 계정에서만 native 어댑터를 연결해요. 계정이 준비되지 않으면 guest 저장소로 우회하지 않아요. 이 연결은 실제 Expo IO·카메라·실기기/UI·출시 승인을 뜻하지 않아요.

키는 `routine.daily-look.v1.<UTF16-hex scope>`, 사진은 문서 `daily-look/<scope>/<sessionUUID>-<role>-<storageUUID>.jpg`예요. 최대 60 UTF16 코드 단위의 비어 있지 않은 accountId만 허용하고 원래 계정 문자열을 파일명에 쓰지 않아요. metadata에는 임시 URI/사진 바이트/EXIF/위치를 넣지 않아요. 종이루틴·옷장·일기 사진과 비교하거나 저장소를 함께 쓰지 않아요.

빈 읽기(null)와 손상·읽기 실패를 구분하고 실패 시 쓰기를 잠가요. 같은 key의 모듈 공용 큐 안에서 재읽기 → 중복 확인 → 두 파일 복사 → metadata await 순서예요. 읽기·복사·metadata 실패는 성공 표시가 아니며, 기존 자료와 미연결 파일을 삭제하지 않아요. 실패한 큐가 다음 작업을 막지는 않아요. 같은 session/capture/hash 재시도는 저장 결과를 재사용해요.

화면별 generation과 mount token을 load/camera/save에 전달해 A→B→A 이전 작업의 결과를 무시해요. 이미 발행한 setItem은 취소/롤백됐다고 주장하지 않아요. 옛 key 큐에서 완료되고 새 owner 읽기가 그 뒤에 정렬돼요. 저장 중 화면 닫기 버튼은 비활성이에요.

카메라만 사용하고 사진 보관함은 열지 않아요. JPEG 변환 결과의 새 cache 파일만 해시/복사해요. 정확히 같은 바이트만 중복이며 시각적 유사성·사람·옷 평가가 아니에요. AI·서버 업로드·보상·원장 호출은 없어요. `ApprovedDailyLookRewardPort`는 호출되지 않는 후속 승인용 타입뿐이에요.

metadata/사진 모두 기존 JSON 백업·복원 밖이에요. JSON 복원은 이 독립 기록을 교체하지 않아요. OS 백업에는 포함될 수 있으나 복원 가능성을 보장하지 않아요. 공유 Provider/schema/backup writer를 수정하지 않아요.

## 검증 범위

- 좁은 3suite는 synthetic account/capture/KV/file 포트만 사용해요. 손상 읽기 잠금, 큐 실패 복구, 두 복사/metadata 실패, 이미 발행한 old write 이후 순서, ABA 응답, 04시, 경로 검증, 중복, 취소/재촬영/권한 거부·재시도를 다뤄요.
- `dailyLookFiles.ts`는 native 어댑터가 호출하는 동일 알고리즘이에요. 가짜 stat/copy로 cache 외부·경로/encoding 우회, 목적 파일 충돌, source 크기·copy 크기 불일치를 확인해요. Expo File/Directory의 실제 디스크 IO나 iPhone 카메라 성공을 뜻하지 않아요.
- UI 테스트는 실제 `DailyLookExperience`의 상태/이벤트를 실행하며 공용 UI primitive와 테마는 대역이에요. iPhone 13 Pro 큰 글자·가로·권한 복귀·사진 출력·OS 복원 검증은 별도예요.

대표님 확인 필요: 보존/교체/삭제/계정 정리 정책, 평가 방식과 보상 수치는 미정이에요. 현재는 자료 보존과 평가·보상 미연결이 기본값이에요.
