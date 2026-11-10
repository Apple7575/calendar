import fs from 'fs';
import path from 'path';
// BL-110: 탭 전환 흐림은 유지하되 라이브러리 기본 150ms보다 빨라야 한다.
const src=fs.readFileSync(path.join(__dirname,'../navigation/PriorityTabs.tsx'),'utf8');
test('탭 전환 속도는 100ms, fade 효과 유지, 움직임 줄이기면 없음',()=>{
 expect(src).toMatch(/TAB_FADE_MS=100/);
 expect(src).toMatch(/animation:reduced\?'none':'fade',transitionSpec:TAB_FADE_SPEC/);
 expect(src).toMatch(/duration:TAB_FADE_MS/);
});
