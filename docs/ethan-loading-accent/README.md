# Ethan 공용 leaf 인계 · 2026-11-11

기준 develop `764abe0aeeb26c80462f9013bfee126b0502a1ed`, 브랜치 `feature/ethan-loading-accent-20261111`이에요. 공용 helper `990caea0` 후 Paul의 추가 소유권 확정으로 GoalHomeScreen·WeekCheckScreen 두 화면에 실제 적용했어요. root/nav/provider는 Felix, 탭 loader는 performance, radio/audiofocus는 Sophie/해당 agent 소유로 유지해요.

## 탭 밖 비동기 작업

```tsx
import {LoadingNotice} from '../../features/routine/LoadingNotice';

<LoadingNotice
  status={error ? 'error' : pending ? 'loading' : 'success'}
  label="기록을 불러오는 중이에요"
  active={isFocused}
/>
```

실제 작업 상태와 짧은 설명을 전달해요. 기본 200ms 뒤 기존 RN ActivityIndicator와 ui.Copy를 표시하고, 완료/실패/idle/이탈/언마운트에 표시·예약 타이머를 정리해요. 200ms는 조정 가능한 깜빡임 방지 시험값이에요. 화면이 마운트된 채 숨겨지면 오너가 focus를 `active`로 전달해요. 오류 문구·재시도·요청취소·disabled·오래된 응답 가드는 오너 책임이에요. 확정되지 않은 %/남은시간 API는 없어요.

버튼 작업은 기존 `<Action loading={busy} label="저장하고 있어요" .../>`를 먼저 써요. 작업 전체에 공용 leaf가 필요하면 버튼과 중복 spinner를 만들지 않아요. 이 컴포넌트는 네트워크·음성·저장·정책·navigation을 호출하지 않아요. 접근성에서는 작업 설명을 가진 단일 indeterminate progressbar와 busy 상태를 노출하고 장식용 자식의 중복 읽기를 숨겨요.

## 보조 역할색

```tsx
import {accentRoles} from '../../theme/accentRoles';
const accent = accentRoles(theme).learning; // learning | rest | record
// 작은 역할 라벨 ink / 작은 라벨 배경 soft / 아이콘 icon
```

기준은 `team-reports/design/accent-roles-20261111/diana/SPEC-ETHAN.md` 및 `palette.json`의 `diana-accent-r1`이에요. `Pick<Theme, 'isDark'>`만 받는 순수 helper이며 light/dark 각 3역할×ink/soft/icon을 반환해요. 기존 theme/colors/ui/barrel은 수정하지 않아요.

한 화면 한 역할색, 작은 라벨/아이콘/짧은 선 최대2곳이에요. 라벨과 아이콘으로 의미를 함께 표시해요. 오류·벌점위험 > 실제 성공 > 주CTA > 보조색 우선순위를 유지해요. 대표녹색/주CTA/성공/위험색, 본문/큰 배경/큰 숫자/캐릭터는 바꾸지 않아요. soft 위 흰글자·solid 보조CTA·투명도 혼합은 금지예요. 다른 배경에서는 대비를 재계산해요.

Ethan 적용은 GoalHome의 learning ‘학습 목표’ 칩, WeekCheck의 record ‘기록 돌아보기’ 칩으로 각 한 곳이에요. 아이콘과 라벨을 함께 표시해요. GoalHome 자체는 await가 없어 기존 초기 LoadingState를 보존하고 동기 계산에 loader를 추가하지 않았어요. WeekCheck의 실제 PromiseLater 선택 저장에는 focus를 받는 LoadingNotice를 연결했고, 주간 저장은 기존 Action loading과 짧은 저장 문구를 사용해요. 주간 저장 성공/실패 모두 finally에서 busy를 정리해요. update에 전달하는 계산/보상/저장 함수와 값은 그대로예요.

Leo 관문 learning, Vera 집중/복습 learning·휴식 rest, 나머지 기록 leaf record는 해당 오너가 명시 적용해요.

## 검수와 한계

누락표는 [LOADING-GAPS.md](LOADING-GAPS.md)에 있어요. 독립 읽기 코드리뷰에서 중간/치명 결함을 발견하지 못했고 June 1차→Diana 최종 검수를 요청해요. 실제 두 화면 컴포넌트를 메모리 fixture로 렌더한 390×844 light/dark 웹 검사와 PNG10장·Base64 내장 HTML을 준비했어요. 계정/디스크/클라우드는 연결하지 않았고 실제 update Promise는 검수자가 완료/실패를 주입했어요. iPhone13Pro·VoiceOver·큰글자·실제 사용자 저장 세션은 미검증이에요. 웹/단위검사를 최종 시각 PASS로 확대하지 않아요. 빌드/merge/push/외부 API 호출은 없어요.

재현: `EXPO_NO_DOTENV=1 EXPO_OFFLINE=1` 환경에서 이 tree의 Expo dev server 8131을 띄우고 `node scripts/check-ethan-goal-week-web.cjs`, `node scripts/package-ethan-goal-week-review.cjs`를 실행해요. 검수 URL은 `http://127.0.0.1:8131/ethan-goal-week-review.html?screen=goals&theme=light`이며 screen=week, theme=dark를 바꿀 수 있어요. 격리 entry는 앱에서 import하지 않아요. 자체 요청은 localhost만 허용해요.

실물 경로: `C:/Users/SSAFY/Desktop/routine-portfolio/team-reports/review/ethan-loading-accent/screen-followup/index.html`. 원본 PNG10장과 source SHA256·체크 결과는 같은 폴더 `web-result.json`에 있어요.
