import fs from 'fs';
import path from 'path';
// CK7C9: 빠른 연속 전환에서 나타나기 페이드가 누적되지 않는다.
const src=fs.readFileSync(path.join(__dirname,'../navigation/PriorityTabs.tsx'),'utf8');
test('tab appear animation is disabled while tap feedback and hidden-tab freezing remain',()=>{
 expect(src).toMatch(/animation:'none'/);
 expect(src).not.toMatch(/animation:reduced\?'none':'fade'/);
 expect(src).toMatch(/freezeOnBlur:Platform.OS!=='web'/);
 expect(src).toMatch(/minHeight:57/);
});
