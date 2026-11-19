import {NOTIFICATION_SCREENS,notificationScreen,notificationSubject} from '../lib/notificationRoute';

// BL-04 (Felix 11/8): 알림을 누르면 허용 목록 4개 화면만 연다. 목록 밖·빈 값·이상한 값은 앱만 열고 아무 데도 가지 않는다.
// 화면만 고르고 아무것도 시작하지 않는다(focusLink 원칙). 다음 공부 예약 알림 본문의 과목은 20자까지.
test('the four screens today\'s alarms send, and nothing else',()=>{
 // 11/19: 구글 연결 하루 전 알림이 SettingsHub(다시 연결 버튼)를 연다.
 expect([...NOTIFICATION_SCREENS].sort()).toEqual(['Camera','FocusTimer','NightReflection','SettingsHub','WeeklyReview']);
});
test('each allowed screen opens itself',()=>{
 for(const screen of NOTIFICATION_SCREENS)expect(notificationScreen({screen})).toBe(screen);
});
test('outside the list, empty or odd values go nowhere',()=>{
 for(const data of [{screen:'MoneyWallet'},{screen:'Settings'},{screen:''},{screen:' Camera'},{screen:'camera'},{screen:'Camera/../Main'},{screen:'__proto__'},{screen:'constructor'},{screen:['Camera']},{screen:{name:'Camera'}},{screen:7},{screen:null},{},null,undefined,'Camera',[],{params:{screen:'Camera'}}])
  expect(notificationScreen(data)).toBeNull();
});
test('a subject of 20 characters or less is kept as written',()=>{
 expect(notificationSubject('전기기사')).toBe('전기기사');
 expect(notificationSubject('가'.repeat(20))).toBe('가'.repeat(20));
 expect(notificationSubject('  수학  ')).toBe('수학');
});
test('21 characters or more become 19 and an ellipsis (20 in all), counting emoji as one',()=>{
 expect(notificationSubject('가'.repeat(21))).toBe('가'.repeat(19)+'…');
 expect(notificationSubject('가'.repeat(80))).toBe('가'.repeat(19)+'…');
 const emoji='📚'.repeat(25),cut=notificationSubject(emoji);
 expect([...cut]).toHaveLength(20);expect(cut).toBe('📚'.repeat(19)+'…');
});
test('line breaks in a subject do not split the notification',()=>{
 expect(notificationSubject('수학\n2단원')).toBe('수학 2단원');
});
test('the app opens a tapped notification only through the allow list',()=>{
 const fs=require('fs'),path=require('path');
 const app=fs.readFileSync(path.join(__dirname,'..','..','App.tsx'),'utf8') as string;
 expect(app).toMatch(/notificationScreen\(\s*lastNotification\?\.notification\.request\.content\.data\s*\)/);
 expect(app).not.toMatch(/content\.data\?\.screen/);
});
