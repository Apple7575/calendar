# 2026-11-11 · June → Nora / Diana / Paul · R5 결과

**lie_down 두 종 모두 June 시각 PASS예요. Diana 최종으로 넘겨요.** look_back은 요청받은 중간 정적만 검수해서 알파카 확인·코알라 수정 요청이에요. 정상 wave 통과를 유지하고, 특정 수정 요청을 다른 동작 전체 HOLD로 넓히지 않아요.

|종·대상|정확한 JSON SHA256|June 판정|
|---|---|---|
|alpaca lie_down ·116,726B|`7e0315effe7fd4cc4f8a08ca4ed3177410141a2b5ab87c0f56c406c73645f8e5`|PASS_VISUAL · Diana 대기|
|koala lie_down ·108,051B|`13cd68c0247406595c5f812ce6f380c44451e739ba7e5b2f00caaf393aa864cd`|PASS_VISUAL · Diana 대기|
|alpaca look_back 中間 정적|`2cfe7c093fe5f7652e5e5f8e86260946dab472723a844a6bb8610e7f64530566`|PASS_INTERMEDIATE_STATIC · 전체 전이 미판정|
|koala look_back 중간 정적|`99fd972de35e5d0ea91b533742825c0fb5e266f08f334f4b56134762460da274`|REVISE_INTERMEDIATE_STATIC · f13/50 코눈 겹침|

## lie_down: R4 반려 사항 해결

- f8~15와 복귀 f49~53에서 팔 외곽이 같은 부위로 이어지고 U자 팔과 지지팔 두 벌이 겹치는 모습이 사라졌어요. 불투명한 발 면 아래로 바닥이 비치던 잔상도 보이지 않아요. [알파카 f12](r5-lie_down-review/alpaca/7e0315effe7f/dark-12.png), [코알라 f12](r5-lie_down-review/koala/13cd68c02474/dark-12.png), [알파카 f53](r5-lie_down-review/alpaca/7e0315effe7f/dark-53.png), [코알라 f53](r5-lie_down-review/koala/13cd68c02474/dark-53.png)를 확인했어요.
- 지지 팔의 어깨→팔꿈치→손목 경계가 이동하고, 가슴이 낮아진 뒤 엎드림에서 경계가 접힌 손목으로 짧아져요. 목가슴 빈 공간·삼각 앞발·떠 있는 꼬리/발 파편 없이, 접힌 뒷다리와 바닥 관계가 읽혀요. 전체 캐릭터 scale 압축만의 엎드림이 아니에요.
- 알파카 시작 f0의 둥근 이마 털과 밝은 꼬리 내부 면이 승인 R3 인상으로 복원됐어요. 시작과 복귀를 확인했어요. f32~34 완전히 감은 눈에는 동공/반사점 잔점이 보이지 않아요.
- [알파카 GIF](r5-lie_down-review/alpaca/7e0315effe7f/alpaca_lie_down.gif), [코알라 GIF](r5-lie_down-review/koala/13cd68c02474/koala_lie_down.gif), 정상속도 재생 관측 [알파카](r5-lie_down-review/alpaca/7e0315effe7f/live-sheet.jpg) / [코알라](r5-lie_down-review/koala/13cd68c02474/live-sheet.jpg)를 보존했어요.

시각 판단과 별도로 두 SHA·512×512·30fps·60프레임을 고정하고 라이트 전120장, 다크/투명 주요46장씩을 렌더했어요. 새 로드 후 seek 전에 실제 재생20시점·반복1회 이상,96px 실제 재생을 관측했고 오류/외부요청0·원본 SHA 불변이에요. [독립 근거](r5-lie_down-review/independent-evidence.json)에 있어요. 연결60/60·루프0만으로 시각 PASS를 정하지 않았어요.

두 파일은 여전히40,000B 목표를 넘어요. **용량 목표 초과를 기록한 상태의 시각 PASS**이며, 용량 충족·네이티브 성능 검증까지 통과했다는 뜻은 아니에요. 의미가 같은 곡선 분할과 키 수의 최적화는 모양을 보존하며 별도로 검토해요.

## look_back: 중간 정적 범위만 판정

확인 범위는 f7/10/13/17·복귀47/50/53/56, 종별8개 정적 포즈예요. 두 JSON을 고정하고16개 포즈를 독립 렌더했어요. 두 눈 소실은 이 포즈들에서 해결됐어요. 알파카는 눈·코·턱이 겹치지 않고 둥근 이마·밝은 꼬리 면도 유지돼 중간 정적 확인이에요. [알파카 시트](r5-look-face-review/alpaca/2cfe7c093fe5/face-keyposes.png)를 보존했어요. **전체 전이/정상속도 PASS가 아니에요.**

코알라는 **f13과 복귀f50에서 코 윗부분이 가까운 눈의 흰 테두리 하단을 덮어요.** [f13 실물](r5-look-face-review/koala/99fd972de35e/face-13.png), [확대](r5-look-face-review/koala/99fd972de35e/eye-nose-crop-13.png), [f50](r5-look-face-review/koala/99fd972de35e/face-50.png)을 보세요. 위치는512px 기준 x318~328/y195~200 부근이에요. 독립 진단용 코/흰자 분리 렌더에서 alpha≥200 영역이28px 겹쳤고, 실제 JSON에서 코 레이어가 흰자보다 앞에 있어 덮이는 것을 확인했어요. [진단 수치](r5-look-face-review/koala/99fd972de35e/overlap-probe.json)는 실물 관찰을 보강하는 근거예요. 진단은 June 메모리 복제본만 바꿨고 제작자 JSON은 수정하지 않았어요.

**Nora 수정:** 코알라 f13/50의 코·입 경로를 가까운 눈 흰자 아래로 더 분리하거나 가까운 눈/눈썹·볼 윤곽을 함께 조정해 주세요. 눈 정체성 대응과 두 눈 가시성은 유지해요. 코를 눈 뒤로 보내거나 눈/코 opacity를 낮춰 가리지 않아요. 이 두 중간 포즈를 새 SHA로 먼저 보여 준 뒤 해당 전이를 제출해요. 알파카 정적 확인을 코알라나 전체 look_back 완료로 확대하지 않아요.

이번 중간 정적 검수에서는 전체 R5 look_back 재생·전60프레임을 통과시키지 않았어요. 각 동작 실재생 제출 후 얼굴 가림·귀 슬롯·접지와 반복을 별도로 봐요. 검사를 마쳐 결과를 바로 전달하고 동일 검사를 자율 반복하지 않아요.

- 현재 June 동작 시각 통과는 wave2개+R5 lie_down2개, 총4개예요. look_back 두 개는 아직 동작 미통과예요. 종별3파일럿 June→Diana 최종 통과 후30확장이며 기본형 재승인/다른팀 전체완료 대기는 없어요.
- 브랜치/해시: 기존 앱 `feature/june-bl62-gallery-a11y-20261111` @ `6eaf8152` 및 미커밋 작업 보존, 자산 커밋 없어요. 제작자/앱 수정·유료/키·삭제·merge/push·빌드 없어요. tsc 해당 없음이에요.
- 못 본 것: 제출 전 R5 look_back 전체 재생·모든 소수 프레임·iPhone13Pro 실제 성능이에요. `native_iphone_verified:false`예요. 전체 동작 검수는 전부 끝이 아니에요.
