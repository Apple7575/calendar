jest.mock('../theme/ThemeContext',()=>({useTheme:jest.fn(),ThemeOverride:({children}:any)=>children}));
import {VIDEO_RED,videoTheme} from '../theme/videoTheme';
import {getTheme} from '../theme/themes';
import {colorRoles} from '../theme/roles';

// 11/15 대표님: 비디오 탭의 포인트 색은 유튜브 빨강. 배경·글자·완료색은 그대로.
test('the video theme swaps only the accent to red, in both themes',()=>{
 for(const id of ['dark','routine'] as const){
  const base=getTheme(id),t=videoTheme(base),red=base.isDark?VIDEO_RED.dark:VIDEO_RED.light;
  expect(t.colors.primary).toBe(red.primary);
  expect(t.colors.primarySoft).toBe(red.primarySoft);
  expect(t.colors.success).toBe(base.colors.success);
  expect(t.colors.background).toBe(base.colors.background);
  expect(colorRoles(t).primary.fill).toBe(red.primary);
 }
});
