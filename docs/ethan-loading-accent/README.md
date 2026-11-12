# Ethan 공용 leaf 인계 · 2026-11-11

기준 develop `764abe0aeeb26c80462f9013bfee126b0502a1ed`, 브랜치 `feature/ethan-loading-accent-20261111`이에요. 신규 파일만 추가하며 기존 화면 적용은 0개예요. root/nav/provider는 Felix, 탭 loader는 performance, radio/audiofocus는 Sophie/해당 agent 소유로 유지해요.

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

적용 예약은 0개예요. Leo 관문 learning, Vera 집중/복습 learning·휴식 rest, 기록 leaf record는 해당 오너가 명시 적용해요. GoalHome/WeekCheck도 수정하지 않았어요.

## 검수와 한계

누락표는 [LOADING-GAPS.md](LOADING-GAPS.md)에 있어요. 독립 코드리뷰와 June 1차→Diana 최종 검수를 별도로 요청해요. 단위검사는 타이머/상태/접근성 props/팔레트/36개 대비쌍을 확인해요. 실제 앱 연결·화면 재생·iPhone13Pro·VoiceOver·큰글자 검수는 아직 하지 않았어요. 단위검사를 시각 PASS로 확대하지 않아요. 빌드/merge/push/외부 API 호출은 없어요.
