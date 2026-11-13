import fs from 'fs';
import path from 'path';
import {beginTabMeasurement,cancelTabMeasurement,pendingTabMeasurement} from '../lib/tabPerformance';
// 배움 링크: 하단 탭 하나 추가. 다른 탭과 같은 아이콘 묶음(Ionicons 외곽선/채움)과 같은 오류 칸막이를 쓴다.
const tabs=fs.readFileSync(path.join(__dirname,'../navigation/PriorityTabs.tsx'),'utf8');
test('the Learn tab is registered with a guarded, measured screen and an outline/filled icon pair',()=>{
 expect(tabs).toContain("Learn:{label:'배움',icon:'bulb-outline',active:'bulb'}");
 expect(tabs).toContain("guardScreen('tab.learn',LearnHomeScreen)");
 expect(tabs).toContain('<MeasuredTabScreen name="Learn">');
 expect(tabs).toMatch(/<Tab.Screen name="GoalTab" component=\{GoalTab\}\/><Tab.Screen name="Learn" component=\{LearnTab\}\/><Tab.Screen name="Records"/);
});
test('tab switch measurement knows the Learn tab',()=>{
 beginTabMeasurement('Today','Learn');
 expect(pendingTabMeasurement('Learn')).not.toBeNull();
 cancelTabMeasurement('Learn');
});
