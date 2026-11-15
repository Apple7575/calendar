import fs from 'fs';
import path from 'path';
import {beginTabMeasurement,cancelTabMeasurement,pendingTabMeasurement} from '../lib/tabPerformance';
// 11/15: 배움 탭은 '비디오' 탭이 됐다(오늘의 영상). 링크 저장은 그 화면 오른쪽 위 +로 간다. 다른 탭과 같은 아이콘 묶음과 오류 칸막이를 쓴다.
const tabs=fs.readFileSync(path.join(__dirname,'../navigation/PriorityTabs.tsx'),'utf8');
test('the Learn tab (비디오) is registered with a guarded, measured screen and an outline/filled icon pair',()=>{
 expect(tabs).toContain("Learn:{label:'비디오',icon:'play-circle-outline',active:'play-circle'}");
 expect(tabs).toContain("guardScreen('tab.learn',TodayVideosScreen)");
 expect(tabs).toContain('<MeasuredTabScreen name="Learn">');
 expect(tabs).toMatch(/<Tab.Screen name="GoalTab" component=\{GoalTab\}\/><Tab.Screen name="Learn" component=\{LearnTab\}\/><Tab.Screen name="Records"/);
});
test('tab switch measurement knows the Learn tab',()=>{
 beginTabMeasurement('Today','Learn');
 expect(pendingTabMeasurement('Learn')).not.toBeNull();
 cancelTabMeasurement('Learn');
});
test('link saving lives on its own stack screen',()=>{
 const root=fs.readFileSync(path.join(__dirname,'../navigation/RootNavigator.tsx'),'utf8');
 expect(root).toContain("LearnLinks:guardScreen('screen.LearnLinks',withVideoTheme(LearnHomeScreen))");
 expect(root).toContain('<Stack.Screen name="LearnLinks" component={Guarded.LearnLinks}');
});
test('the 비디오 tab item turns YouTube red when selected (others idle in glass white)',()=>{
 expect(tabs).toContain("selected?(route==='Learn'?videoRed:c.primary):GLASS_BAR.idle");
});
