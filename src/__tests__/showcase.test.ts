import {isShowcase,setShowcase,showcaseAllows,showcaseData} from '../lib/showcase';
import {openSavedData,setAsideCount} from '../lib/safeLoad';
import {moneySummary,validateMoneyState} from '../lib/moneyRewards';
import {readGoals} from '../lib/routineGoals';
import {routineDay} from '../lib/routineModel';

const NOW=new Date(2026,10,8,20,0);

test('예시 데이터는 앱의 저장 검사를 그대로 통과한다(빠지는 줄 0)',()=>{
 const data=showcaseData(NOW);
 expect(setAsideCount(openSavedData(data))).toBe(0);
 expect(()=>validateMoneyState(data)).not.toThrow();
});

test('30일 기록, 목표 2개, 공부 세션, 돈 지갑이 채워진다',()=>{
 const data=showcaseData(NOW);
 expect(Object.keys(data.days)).toHaveLength(30);
 expect(Object.keys(data.days).sort().at(-1)).toBe(routineDay(NOW));
 expect(readGoals(data).goals.map(g=>g.title)).toEqual(['JLPT N3 합격','영어 면접 준비']);
 expect(data.bookSessions!.length).toBeGreaterThan(20);
 expect(data.words).toHaveLength(12);
 const money=moneySummary(data) as {balance?:number};
 expect(data.money!.entries.some(e=>e.kind==='reward')).toBe(true);
 expect(data.money!.entries.some(e=>e.kind==='expense')).toBe(true);
 if(typeof money.balance==='number')expect(money.balance).toBeGreaterThan(0);
});

test('같은 날짜면 늘 같은 예시(캡처가 매번 같다)',()=>{
 expect(JSON.stringify(showcaseData(NOW))).toBe(JSON.stringify(showcaseData(NOW)));
});

test('켠 상태는 메모리에만 있고 기본은 꺼짐',()=>{
 expect(isShowcase()).toBe(false);
 setShowcase(true);expect(isShowcase()).toBe(true);
 setShowcase(false);expect(isShowcase()).toBe(false);
});

test('큰 타이머·잠금·백업·말하기·일기 화면은 예시 모드에서 열지 않는다',()=>{
 for(const route of ['FocusTimer','BookStudy','EmergencyUnlock','RoutineScreenTime','ScreenTimeTest','GuidedRoutine','RoutineBackup','SpeakingSession','DiaryEdit','DiaryDetail','DayDetail','LegacyCalendar','Camera','Gallery','NextStudy','PriorityPause','SettingsHub','ExperienceSettings','Settings'])expect(showcaseAllows(route)).toBe(false);
 for(const route of ['Main','GoalDetail','StudyLog','MoneyWallet'])expect(showcaseAllows(route)).toBe(true);
});
