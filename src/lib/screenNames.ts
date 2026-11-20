/**
 * BL-41: "이상해요" 시트·목록에 보여 줄 쉬운 화면 이름. route 이름(코드 이름)만 받는다.
 * 없는 이름은 route 이름 그대로 보여 준다(복사 글에는 늘 route 이름이 들어간다).
 */
const NAMES:Record<string,string>={
 Today:'오늘',Study:'학습',GoalTab:'목표',Learn:'비디오',Records:'기록',
 SettingsHub:'나의 설정',BuildCheck:'이번 빌드 확인',UseGate:'입장 체크',SpeechBench:'말하기 인식 시험',AiUsage:'AI 사용·비용',ExperienceSettings:'소리와 화면',
 FocusTimer:'큰 타이머',BookStudy:'책 공부',NightReflection:'밤 돌아보기',NextStudy:'다음 공부 예약',
 TimeWallet:'시간 보관함',MoneyWallet:'돈 보상 지갑',StreakDetail:'연속 실천',WeekCheck:'주간 확인',
 EmergencyUnlock:'긴급 해제',SpeakingHome:'말하기 첫 화면',FocusHome:'집중 첫 화면',SpeakingTopic:'말하기 주제',SpeakingSession:'말하기',SpeakingCustomQuestion:'질문 직접 입력',SpeakingLinkQuestions:'링크로 질문 만들기',SpeakingLinkDigest:'링크 AI 정리',SpeakingPack:'내 질문 묶음',SpeakingImport:'외부 대화 등록',SpeakingHistory:'내 질문 기록',SpeakingQuestion:'질문 기록',SpeakingAttempt:'회차 기록',SpeakingSettings:'말하기 설정',CreatorFollow:'링크로 따라 하기',CreatorScript:'유튜버 대본',CreatorRecord:'유튜버 촬영',CreatorReview:'촬영 돌아보기',CreatorAfter:'올린 기록',DiaryDetail:'일기',DailyTimeline:'하루 기록',
 GuidedRoutine:'루틴 따라 하기',RoutineSetup:'아침·저녁 루틴',RoutineScreenTime:'제한 앱과 권한',RoutineBackup:'백업·복구',
 StudySettings:'내 단어장',DeckCards:'단어 카드',SavedStudy:'모아둔 단어',FriendAlbum:'친구 앨범',Recall:'다시 꺼내기',CommuteRadio:'통근 라디오',LongRadio:'긴 라디오',StudyPreferences:'보상·학습 규칙',
 PriorityPlan:'중요한 공부·첫 행동',GoalDetail:'목표 자세히',LearnLinkDetail:'배움 링크',LearnLinks:'링크 저장',VideoPreview:'영상 미리보기',VideoPlayer:'영상 재생',DailyLook:'오늘의 모습',RecallWrite:'3줄 쓰기',StrangeList:'내가 남긴 이상해요',StrangeDetail:'이상해요',
 RoutineStudySession:'단어 공부',DiaryEdit:'일기 쓰기',DiaryListen:'일기 듣기',RoutineWorkout:'운동 루틴',RoutineMorning:'아침 루틴',
 EarnedReward:'보상 받기',Camera:'카메라',PhotoViewer:'사진 보기',Gallery:'사진첩',PriorityPause:'잠깐 멈춤',DayDetail:'하루 자세히',
 Calendar:'달력',RoutineHistory:'루틴 기록',RoutineReward:'루틴 보상',RoutinePlayer:'루틴 재생',Routines:'이전 캘린더 루틴',
 StudyHistory:'공부 기록',StudyLog:'공부 일지',StudyForecast:'공부 예보',HabitOrderSettings:'하루 순서·60분 보너스',
 AnimalPreview:'동물 친구 동작 검수',ConceptLab:'개념 실험실',JapaneseSample:'일본어 샘플',JapaneseQuiz:'문장 문제',
 Login:'로그인',Main:'홈',More:'더보기',Goals:'목표 목록',Workout:'운동',Meals:'식단',LifeLog:'생활 기록',
 WeeklyReview:'주간 돌아보기',Recap:'돌아보기',Timeline:'타임라인',EventEdit:'일정 편집',QuickAdd:'빠른 추가',
 LegacyCalendar:'기존 캘린더',LegacyToday:'기존 오늘',LegacyReport:'기존 일기·생활 리포트',LegacyInterests:'모든 기록·기존 도구',
 Settings:'기존 설정',Pomodoro:'뽀모도로',Vocab:'단어장',Expressions:'표현',Speech:'말하기 연습',Body:'몸 기록',
 Anniversaries:'기념일',MemoryMap:'추억 지도',Avoid:'피할 것',Style:'스타일',ScreenTimeTest:'스크린타임 시험',
};
export function screenLabel(route:string|null|undefined):string{return route?NAMES[route]??route:'알 수 없는 화면';}
