// 한국어 라디오 번들 회차 목록(11/20). 형식은 같은 폴더의 README.md.
// 회차마다 assets/radio/ko-<주제>-NN/episode.ts 하나를 만들고 여기에 import해서 배열에 넣는다(주제·번호 순서).
// 아직 회차가 없으면 빈 배열이어도 된다: 앱은 주제마다 "새 회차 만들기"만 보여 준다.
import type {KoBundledEpisode} from '../../../src/lib/koRadio';

export const KO_BUNDLED_EPISODES: KoBundledEpisode[] = [
  // 예) import {episode as koHabit01} from '../ko-habit-01/episode'; 를 위에 쓰고 여기에 koHabit01,
];
