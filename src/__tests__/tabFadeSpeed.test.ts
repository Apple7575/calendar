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
// 11/14: 단어 학습처럼 위에 열린 화면이 있을 때 아래 탭 화면은 멈춰 두어, 채점마다 다시 그리지 않는다.
test('the tab screens freeze while another screen is pushed over them',()=>{
 const root=fs.readFileSync(path.join(__dirname,'../navigation/RootNavigator.tsx'),'utf8');
 expect(root).toMatch(/name="Main" component=\{MainTabs\} options=\{\{ headerShown: false, freezeOnBlur: true \}\}/);
});
