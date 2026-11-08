/**
 * BL-41: "이상해요" 시트·목록에 보여 줄 쉬운 화면 이름. route 이름(코드 이름)만 받는다.
 * 없는 이름은 route 이름 그대로 보여 준다(복사 글에는 늘 route 이름이 들어간다).
 */
const NAMES:Record<string,string>={
 Today:'오늘',Study:'학습',GoalTab:'목표',Records:'기록',
 SettingsHub:'나의 설정',BuildCheck:'이번 빌드 확인',AiUsage:'AI 사용·비용',ExperienceSettings:'소리와 화면',
 FocusTimer:'큰 타이머',BookStudy:'책 공부',NightReflection:'밤 돌아보기',NextStudy:'다음 공부 예약',
 TimeWallet:'시간 보관함',MoneyWallet:'돈 보상 지갑',StreakDetail:'연속 실천',WeekCheck:'주간 확인',
 EmergencyUnlock:'긴급 해제',SpeakingSession:'말하기',DiaryDetail:'일기',DailyTimeline:'하루 기록',
 GuidedRoutine:'루틴 따라 하기',RoutineSetup:'아침·저녁 루틴',RoutineScreenTime:'제한 앱과 권한',RoutineBackup:'백업·복구',
 StudySettings:'내 단어장',DeckCards:'단어 카드',SavedStudy:'모아둔 단어',Recall:'다시 꺼내기',StudyPreferences:'보상·학습 규칙',
 PriorityPlan:'중요한 공부·첫 행동',GoalDetail:'목표 자세히',StrangeList:'내가 남긴 이상해요',StrangeDetail:'이상해요',
};
export function screenLabel(route:string|null|undefined):string{return route?NAMES[route]??route:'알 수 없는 화면';}
