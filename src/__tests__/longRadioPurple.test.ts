import {THEMES} from '../theme/themes';
import {PODCAST_PURPLE,podcastTheme} from '../features/routine/podcastTheme';

// 대표님 11/13: 긴 라디오만 팟캐스트 보라색 포인트. 다른 색과 원래 테마는 그대로.
test('long radio swaps only primary and primarySoft to podcast purple, light and dark',()=>{
 for(const theme of THEMES){
  const purple=podcastTheme(theme),tone=theme.isDark?PODCAST_PURPLE.dark:PODCAST_PURPLE.light;
  expect(purple.colors.primary).toBe(tone.primary);
  expect(purple.colors.primarySoft).toBe(tone.primarySoft);
  expect(purple.colors.text).toBe(theme.colors.text);
  expect(purple.colors.background).toBe(theme.colors.background);
  expect(theme.colors.primary).not.toBe(tone.primary);
 }
});
