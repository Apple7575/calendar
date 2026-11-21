# 한국어 라디오 번들 회차 형식

앱 코드: `src/lib/koRadio.ts`(타입 `KoBundledEpisode`), 목록: `assets/radio/ko/koRadioEpisodes.ts`.

## 폴더

```
assets/radio/ko-<주제>-<NN>/
  episode.ts        # 회차 하나(아래 꼴)
  s001.mp3 s002.mp3 …   # 문장마다 음성 하나, lines 순서와 같은 번호(1부터, 세 자리)
```

주제 id(꼭 이 중 하나): `habit`(습관·집중·시간 관리) · `book`(책 한 권 이야기) · `dev`(개발자로 성장하기) · `mind`(마음 다루기) · `money`(돈과 경제 기본기, 종목 추천 금지) · `creator`(말하기·유튜버 성장).
회차 id = 폴더 이름 = `ko-<주제>-<NN>` (예: `ko-habit-01`).

## episode.ts

```ts
import type {KoBundledEpisode} from '../../../src/lib/koRadio';

export const episode: KoBundledEpisode = {
  id: 'ko-habit-01',          // 폴더 이름과 같게
  topic: 'habit',             // 위 주제 id
  n: 1,                       // 주제 안 번호
  title: '2분 규칙으로 시작하기', // 25자 이내
  summary: ['핵심 1줄', '핵심 2줄', '핵심 3줄'], // 1~3줄, 각 40자 이내(새 회차가 겹치지 않게 서버에 보냄)
  lines: [
    {speaker: '하루', text: '안녕하세요, 하루예요.', audio: require('./s001.mp3')},
    {speaker: '소라', text: '소라입니다. 오늘은 습관 이야기를 해 볼게요.', audio: require('./s002.mp3')},
    // … 한 줄 = 한국어 한 문장(. ? ! 하나로 끝남), 200자 이내
  ],
};
```

- `speaker`는 `'하루'` 또는 `'소라'`만. `require`는 글자 그대로(Metro 규칙), 파일 이름은 `s` + 세 자리 번호.
- 앱 안에서 문장 id는 `ko-habit-01.s001`, 음성 키는 `ko-habit-01/s001`로 자동으로 만든다.
- 목소리는 앱에서 만드는 회차와 맞춘다: 하루 = `cedar`, 소라 = `marin` (gpt-4o-mini-tts, 차분한 한국어 라디오 진행자 지시).
- mp3는 회차 하나에 너무 크지 않게(15분 ≈ 10MB 이하 권장).

## 목록에 넣기

`koRadioEpisodes.ts` 위에 `import {episode as koHabit01} from '../ko-habit-01/episode';`를 쓰고
`KO_BUNDLED_EPISODES` 배열에 `koHabit01`을 넣는다. 주제 안 순서 = 배열 순서.
