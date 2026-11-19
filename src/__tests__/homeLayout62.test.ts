// Build 62 home feedback (#FJWDW, #THJT7, #493XS), updated for the 11/19 A2 layout: source-level layout guards for the Today tab.
const fs=require('fs'),path=require('path');
const home=fs.readFileSync(path.join(__dirname,'..','features/routine/PriorityHomeScreen.tsx'),'utf8') as string;

test('#FJWDW: the stats line has no caption under the icons, but VoiceOver still hears what each number is',()=>{
 const metrics=home.slice(home.indexOf('testID="home-metrics"'),home.indexOf('// 당겨서 새로고침'));
 expect(metrics).not.toContain('>{metric.label}</Text>');
 expect(metrics).toContain("accessibilityLabel={metric.label+' '+metric.value+metric.unit}");
});
test('#FJWDW + 11/19: date, title, then ONE summary line (values + one-tap time switch), then the now card',()=>{
 const date=home.indexOf('tone={2}>{date}</StdText>'),status=home.indexOf('testID="home-status"'),toggle=home.indexOf('<RewardUseToggle toolbar leading={summary}/>'),card=home.indexOf('<HomeBookmarkCard');
 expect(date).toBeGreaterThan(-1);expect(status).toBeGreaterThan(date);expect(toggle).toBeGreaterThan(status);expect(card).toBeGreaterThan(toggle);
 expect(home.match(/<RewardUseToggle/g)).toHaveLength(1);
});
test('#THJT7: bottom duplicates are gone; order bonus lives in the "…" menu with its original destination',()=>{
 expect(home).not.toContain("label:'함께 쌓은 기록'");
 expect(home).not.toContain("label:'돈 보상 지갑'");
 const start=home.indexOf('<HomeMoreMenu'),menu=home.slice(start,home.indexOf('label="프로필·설정"',start));
 expect(menu).toContain("label:'실천 순서 보너스'");expect(menu).toContain("nav.navigate('HabitOrderSettings')");
 // money stays reachable from the top: the money number opens its sheet whose detail goes to MoneyWallet
 expect(home).toContain("kind==='streak'?'StreakDetail':kind==='time'?'TimeWallet':'MoneyWallet'");
});
test('#493XS: the schedule popup is mounted on home from the same events list',()=>{
 expect(home).toContain('useTodaySchedulePopup({events,dayKey,accountId,ready,focused})');
 expect(home).toContain('<TodaySchedulePopup visible={schedulePopup.open}');
});
