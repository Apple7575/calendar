import {ExperienceFeedbackPreview} from './src/features/routine/ExperienceFeedbackPreview';
import {ExperienceFeedbackRoot} from './src/features/routine/ExperienceFeedbackProvider';
import {ExperienceNativeModalHost} from './src/features/routine/ExperienceNativeModal';
import {priorityDemoData} from './src/features/routine/priorityDemo.web';
import {albumDemoData} from './src/features/routine/albumDemo.web';
import {PriorityPauseScreen} from './src/features/routine/PriorityPauseScreen';
import {PriorityPlanScreen} from './src/features/routine/PriorityPlanScreen';
import {GoalDetailScreen} from './src/features/routine/GoalDetailScreen';
import {WeekCheckScreen} from './src/features/routine/WeekCheckScreen';
import {NightReflectionScreen} from './src/features/routine/NightReflectionScreen';
import {BuildCheckScreen} from './src/features/routine/BuildCheckScreen';
import {SpeechBenchScreen} from './src/features/routine/SpeechBenchScreen';
import {UseGateScreen} from './src/features/routine/UseGateScreen';
import {AiUsageScreen} from './src/features/routine/AiUsageScreen';
import {CommitmentGate} from './src/features/routine/CommitmentGate';
import {NextStudyGate} from './src/features/routine/NextStudyGate';
import {NextStudyScreen} from './src/features/routine/NextStudyScreen';
import {RestAlarmGate} from './src/features/routine/RestAlarmGate';
import { CelebrationHost } from "./src/features/routine/Celebration";
import {FocusNoiseHost} from "./src/features/routine/FocusNoise";
import {EarnedRewardScreen} from './src/features/routine/EarnedRewardScreen';
import {AnimalPreviewScreen} from './src/features/routine/AnimalPreviewScreen';
import {FocusDesignGallery} from './src/features/routine/FocusClock';
import {FocusTimerScreen} from './src/features/routine/FocusTimerScreen';
﻿import {HabitOrderSettingsScreen} from './src/features/routine/HabitOrderSettingsScreen';
import { DayDetailScreen } from "./src/screens/DayDetailScreen";
import {SettingsHubScreen,ExperienceSettingsScreen} from './src/features/routine/SettingsHubScreen';
import {TimeWalletScreen} from './src/features/routine/TimeWalletScreen';
import {DiaryDetailScreen} from './src/features/routine/DiaryDetailScreen';
import { StudyHistoryScreen } from './src/features/routine/StudyHistoryScreen';
import {DailyTimelineScreen} from './src/features/routine/DailyTimeline';
import {StudyLogScreen} from './src/features/routine/StudyLogScreen';
import {StudyForecastScreen} from './src/features/routine/StudyForecastScreen';
import {MoneyWalletScreen} from './src/features/routine/MoneyWalletScreen';
import {StreakDetailScreen} from './src/features/routine/StreakDetailScreen';
import { PhotoViewerScreen } from "./src/screens/PhotoViewerScreen";
import { DiaryListenScreen } from "./src/screens/DiaryListenScreen";
import { DiaryEditScreen } from "./src/screens/DiaryEditScreen";
import { DeckCardsScreen } from "./src/features/routine/DeckCardsScreen";
import {CommuteRadioScreen} from './src/features/routine/CommuteRadioScreen';
import {LongRadioScreen} from './src/features/routine/LongRadioScreen';
import { StudyPreferencesScreen } from "./src/features/routine/StudySettingsScreens";
import {JapaneseSampleScreen} from './src/features/conceptLab/JapaneseSampleScreen';
import {JapaneseQuizScreen} from './src/features/routine/JapaneseQuizScreen';
import {ConceptLabScreen} from './src/features/conceptLab/ConceptLabScreen';
import { useSession } from "./src/hooks/useSession";
import { GuidedRoutineScreen } from "./src/features/routine/GuidedRoutineScreen";
import { BookStudyScreen } from "./src/features/routine/BookStudyScreen";
import {SpeakingSessionScreen} from './src/features/routine/SpeakingSessionScreen';
import {SpeakingHomeScreen} from './src/features/routine/SpeakingHomeScreen';
import {SpeakingTopicScreen} from './src/features/routine/SpeakingTopicScreen';
import {SpeakingCustomQuestionScreen} from './src/features/routine/SpeakingCustomQuestionScreen';
import {SpeakingLinkQuestionsScreen} from './src/features/routine/SpeakingLinkQuestionsScreen';
import {SpeakingLinkDigestScreen} from './src/features/routine/SpeakingLinkDigestScreen';
import {SpeakingPackScreen} from './src/features/routine/SpeakingPackScreen';
import {SpeakingImportScreen} from './src/features/routine/SpeakingImportScreen';
import {SpeakingHistoryScreen} from './src/features/routine/SpeakingHistoryScreen';
import {SpeakingQuestionScreen} from './src/features/routine/SpeakingQuestionScreen';
import {SpeakingAttemptScreen} from './src/features/routine/SpeakingAttemptScreen';
import {SpeakingSettingsScreen} from './src/features/routine/SpeakingSettingsScreen';
import {EmergencyUnlockScreen} from './src/features/routine/EmergencyUnlockScreen';
import { BackupScreen } from "./src/features/routine/BackupScreen";
import { SavedStudyScreen } from "./src/features/routine/SavedStudyScreen";
import { FriendAlbumScreen } from "./src/features/routine/FriendAlbumScreen";
import n3Deck from './assets/decks/n3-vocabulary.json';
import n2Deck from './assets/decks/n2-vocabulary.json';
import { emptyData,mergePublishedDeck } from './src/lib/routineModel';
import React, { useState } from "react";
import { NavigationContainer, useNavigationContainerRef } from "@react-navigation/native";
import { StrangeHost } from "./src/features/routine/StrangeHost";
import { StrangeDetailScreen, StrangeListScreen } from "./src/features/routine/StrangeListScreen";
import { noteScreen } from "./src/lib/trail";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { Text, View } from "react-native";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";
import { RoutineProvider } from "./src/features/routine/RoutineProvider";
import { FocusLinkOpener } from "./src/features/routine/FocusLinkOpener";
import { MainTabs } from "./src/navigation/MainTabs";
import { RoutineMorningScreen, RoutineRewardScreen, RoutineWorkoutScreen } from "./src/features/routine/RoutineFlowScreens";
import { RoutineStudySessionScreen, StudySettingsScreen } from "./src/features/routine/StudyScreens";
import { RoutineHistoryScreen } from "./src/features/routine/RecordScreens";
import { Action, CardView, Copy, Page } from "./src/features/routine/ui";
import { RootStackParamList } from "./src/navigation/types";
import { MotionProvider } from "./src/features/routine/motion";
import { DesktopDeckManager } from "./src/features/routine/DesktopDeckManager";
import { RoutineSetupScreen } from "./src/features/routine/RoutineSetupScreen";
import { BoriPreviewScreen } from "./src/features/routine/BoriPreview.web";
import { setShowcase, useShowcase } from "./src/lib/showcase";
import { ShowcaseRoutineProvider } from "./src/features/routine/ShowcaseRoutineProvider";
import { ShowcaseBadge, showcaseLayout } from "./src/features/routine/ShowcaseViews";
// BL-39: ?showcase=1 이면 예시 기록 모드로 연다(캡처 확인용). 앱에서는 설정 > 소리와 화면에서 켠다.
if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get("showcase") === "1") setShowcase(true);

const Stack = createNativeStackNavigator<RootStackParamList>();
function DeviceOnly({ navigation }: { navigation: { goBack: () => void } }) {
  return <Page title="아이폰에서 사용할 기능"><CardView><Copy>이 미리보기에서는 새 루틴 화면과 학습 흐름을 둘러볼 수 있어요. 스크린타임 차단과 기존 앱 기능은 아이폰 앱에서 사용할 수 있어요.</Copy><Action label="돌아가기" onPress={() => navigation.goBack()} /></CardView></Page>;
}
function Preview() {
  const {session}=useSession();
  const priorityDemo=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get('priorityDemo')==='1';
  const speakingDemo=priorityDemo&&new URLSearchParams(window.location.search).get('speakingDemo')==='1';
  const demo=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get('studyDemo')==='1';
  const n2Demo=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get('n2Demo')==='1';
  const conceptDemo=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get('conceptDemo')==='1';
  const japaneseDemo=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get('japaneseDemo')==='1';
  const albumDemo=typeof window!=="undefined"&&new URLSearchParams(window.location.search).get('albumDemo')==='1';
  const [demoData]=useState(()=>albumDemo?albumDemoData():priorityDemo?priorityDemoData():n2Demo?mergePublishedDeck(emptyData(),{...n2Deck,schema:'routine.japanese-deck.v1'}):demo?mergePublishedDeck(emptyData(),{...n3Deck,schema:'routine.japanese-deck.v1'}):undefined);
  const { colors: c } = useTheme();
  const navigation = useNavigationContainerRef<RootStackParamList>();
  const [wide,setWide]=useState(false);
  const showcase=useShowcase();
  const feedbackScope=showcase?'showcase':japaneseDemo?'web-japanese-demo':conceptDemo?'web-concept-demo':priorityDemo?'web-priority-demo':n2Demo?'web-n2-demo':demo?'web-study-demo':session?`web-preview:${session.user.id}`:'web-preview';
  // BL-41: 앱(App.tsx)과 같게 지금 화면을 발자국과 이상해요 안내에 넘긴다
  const [screen,setScreen]=useState<string|null>(null);
  const seeScreen=()=>{const name=navigation.getCurrentRoute()?.name??null;noteScreen(name);setScreen(name);return name;};
  return <View style={{ flex: 1, backgroundColor: "#E9ECEF", alignItems: "center" }}>
    <View style={{ width: "100%", maxWidth: wide?undefined:460, flex: 1, backgroundColor: c.surface }}>
      <View style={{ paddingVertical: 9, paddingHorizontal: 16, backgroundColor: c.primarySoft }}><Text style={{ color: c.text, fontSize: 12, textAlign: "center" }}>{priorityDemo?'중요한 공부 실험 · 예시 데이터 · 앱 차단 미지원':demo?'단어 학습 실험 · 예시 데이터 · 앱 차단 미지원':'웹 미리보기 · 이 브라우저에만 기록 저장 · 앱 차단 미지원'}</Text>{priorityDemo||demo?<Text accessibilityRole="button" onPress={()=>{localStorage.removeItem(priorityDemo?'routine.v1.web-priority-demo':'routine.v1.web-study-demo');window.location.reload()}} style={{textAlign:'center',fontSize:12,color:c.primary,paddingTop:5}}>예시 초기화</Text>:null}
      </View>
      <ExperienceNativeModalHost scope={feedbackScope}>
      {((content:React.ReactNode)=>showcase?<ShowcaseRoutineProvider key="showcase">{content}<ShowcaseBadge/></ShowcaseRoutineProvider>:<RoutineProvider key={japaneseDemo?'japanese-demo':conceptDemo?'concept-demo':priorityDemo?'priority-demo':n2Demo?'n2-demo':demo?'study-demo':session?.user.id??'preview'} userId={japaneseDemo?'web-japanese-demo':conceptDemo?'web-concept-demo':priorityDemo?'web-priority-demo':n2Demo?'web-n2-demo':demo?'web-study-demo':session?`web-preview:${session.user.id}`:'web-preview'} cloudUserId={priorityDemo||n2Demo||demo||conceptDemo||japaneseDemo?undefined:session?.user.id} initialData={demoData}>{content}</RoutineProvider>)(<>
        <NavigationContainer onStateChange={()=>setWide(['FocusTimer','GuidedRoutine'].includes(seeScreen()??''))} ref={navigation} onReady={()=>{seeScreen();if(speakingDemo)navigation.navigate('SpeakingHome');else if(albumDemo)navigation.navigate('FriendAlbum');else if(japaneseDemo)navigation.navigate('JapaneseSample');else if(conceptDemo)navigation.navigate('ConceptLab');else if(demo||n2Demo)navigation.navigate('RoutineStudySession',{level:'full'})}}>
        <ExperienceFeedbackRoot>
          <StrangeHost screen={screen} navigate={(route)=>{if(navigation.isReady())navigation.navigate(route);}}>
          <Stack.Navigator screenOptions={{ headerShown: false }} screenLayout={showcase?showcaseLayout:undefined}>
            <Stack.Screen name="Main" component={MainTabs} />
            <Stack.Screen name="StrangeList" component={StrangeListScreen} options={{headerShown:false}}/>
            <Stack.Screen name="StrangeDetail" component={StrangeDetailScreen} options={{headerShown:false}}/>
            <Stack.Screen name="PriorityPause" component={PriorityPauseScreen} options={{headerShown:false}}/>
          <Stack.Screen name="PriorityPlan" component={PriorityPlanScreen} options={{headerShown:false}}/>
          <Stack.Screen name="GoalDetail" component={GoalDetailScreen}/>
          <Stack.Screen name="WeekCheck" component={WeekCheckScreen}/>
          <Stack.Screen name="NightReflection" component={NightReflectionScreen}/>
          <Stack.Screen name="NextStudy" component={NextStudyScreen}/>
          <Stack.Screen name="BuildCheck" component={BuildCheckScreen}/>
          <Stack.Screen name="SpeechBench" component={SpeechBenchScreen}/>
          <Stack.Screen name="UseGate" component={UseGateScreen}/>
          <Stack.Screen name="AiUsage" component={AiUsageScreen}/>
          <Stack.Screen name="SettingsHub" component={SettingsHubScreen}/>
            <Stack.Screen name="ExperienceSettings" component={ExperienceSettingsScreen}/>
            <Stack.Screen name="TimeWallet" component={TimeWalletScreen}/><Stack.Screen name="HabitOrderSettings" component={HabitOrderSettingsScreen}/>
            <Stack.Screen name="DiaryDetail" component={DiaryDetailScreen}/>
            <Stack.Screen name="RoutineMorning" component={RoutineMorningScreen} />
            <Stack.Screen name="RoutineWorkout" component={RoutineWorkoutScreen} />
            <Stack.Screen name="RoutineReward" component={RoutineRewardScreen} />
            <Stack.Screen name="EarnedReward" component={EarnedRewardScreen} options={{headerShown:false,animation:"fade"}}/>
            <Stack.Screen name="RoutineStudySession" component={RoutineStudySessionScreen} />
            <Stack.Screen name="RoutineHistory" component={RoutineHistoryScreen} />
            <Stack.Screen name="StudyHistory" component={StudyHistoryScreen} /><Stack.Screen name="DailyTimeline" component={DailyTimelineScreen} /><Stack.Screen name="StudyLog" component={StudyLogScreen} />
            <Stack.Screen name="StudyForecast" component={StudyForecastScreen} />
            <Stack.Screen name="MoneyWallet" component={MoneyWalletScreen} />
            <Stack.Screen name="StreakDetail" component={StreakDetailScreen} />
            <Stack.Screen name="RoutineSetup" component={RoutineSetupScreen} />
            <Stack.Screen name="GuidedRoutine" component={GuidedRoutineScreen} options={{headerShown:false}}/>
            <Stack.Screen name="AnimalPreview" component={AnimalPreviewScreen} options={{headerShown:false}}/>
            <Stack.Screen name="FocusTimer" component={FocusTimerScreen} options={{headerShown:false}}/>
            <Stack.Screen name="BookStudy" component={BookStudyScreen} options={{headerShown:false}}/>
            <Stack.Screen name="SpeakingSession" component={SpeakingSessionScreen} options={{headerShown:false}}/>
            <Stack.Screen name="SpeakingHome" component={SpeakingHomeScreen}/>
            <Stack.Screen name="SpeakingTopic" component={SpeakingTopicScreen}/>
            <Stack.Screen name="SpeakingCustomQuestion" component={SpeakingCustomQuestionScreen}/>
            <Stack.Screen name="SpeakingLinkQuestions" component={SpeakingLinkQuestionsScreen}/>
            <Stack.Screen name="SpeakingLinkDigest" component={SpeakingLinkDigestScreen}/>
            <Stack.Screen name="SpeakingPack" component={SpeakingPackScreen} options={{headerShown:false}}/>
            <Stack.Screen name="SpeakingImport" component={SpeakingImportScreen} options={{headerShown:false}}/>
            <Stack.Screen name="SpeakingHistory" component={SpeakingHistoryScreen} options={{headerShown:false}}/>
            <Stack.Screen name="SpeakingQuestion" component={SpeakingQuestionScreen} options={{headerShown:false}}/>
            <Stack.Screen name="SpeakingAttempt" component={SpeakingAttemptScreen} options={{headerShown:false}}/>
            <Stack.Screen name="SpeakingSettings" component={SpeakingSettingsScreen} options={{headerShown:false}}/>
            <Stack.Screen name="EmergencyUnlock" component={EmergencyUnlockScreen} options={{headerShown:false}}/>
            <Stack.Screen name="RoutineBackup" component={BackupScreen} options={{headerShown:false}}/>
            <Stack.Screen name="SavedStudy" component={SavedStudyScreen} />
            <Stack.Screen name="FriendAlbum" component={FriendAlbumScreen} />
            <Stack.Screen name="DeckCards" component={DeckCardsScreen} options={{headerShown:false}}/>
            <Stack.Screen name="JapaneseQuiz" component={JapaneseQuizScreen} options={{headerShown:false}}/>
            <Stack.Screen name="JapaneseSample" component={JapaneseSampleScreen} options={{headerShown:false}}/>
            <Stack.Screen name="StudyPreferences" component={StudyPreferencesScreen} options={{headerShown:false}}/>
            <Stack.Screen name="CommuteRadio" component={CommuteRadioScreen} options={{headerShown:false}}/>
            <Stack.Screen name="LongRadio" component={LongRadioScreen} options={{headerShown:false}}/>
            <Stack.Screen name="DayDetail" component={DayDetailScreen} options={{headerShown:false}}/>
            <Stack.Screen name="PhotoViewer" component={PhotoViewerScreen} options={{headerShown:false}}/>
            <Stack.Screen name="DiaryListen" component={DiaryListenScreen} options={{headerShown:false}}/>
            <Stack.Screen name="DiaryEdit" component={DiaryEditScreen} options={{headerShown:false}}/>
            <Stack.Screen name="StudySettings" component={StudySettingsScreen} />
            <Stack.Screen name="ConceptLab" component={ConceptLabScreen}/>
            {(["RoutineScreenTime", "LegacyCalendar", "LegacyToday", "LegacyReport", "LegacyInterests", "Gallery", "Camera", "Routines", "Settings", "Workout", "EventEdit"] as const).map(name => <Stack.Screen key={name} name={name} component={DeviceOnly} />)}
          </Stack.Navigator>
          </StrangeHost>
          {showcase?null:<><CommitmentGate/>
          <NextStudyGate/>
          <RestAlarmGate/>
          <CelebrationHost/>
          <FocusNoiseHost/></>}
          {/* S2-08: the same opener as the app, so a held calendarapp://focus can be checked in the preview. Web never receives the link itself. */}
          {showcase?null:<FocusLinkOpener signedIn/>}
        </ExperienceFeedbackRoot>
        </NavigationContainer>
      </>)}
      </ExperienceNativeModalHost>
    </View>
  </View>;
}
export default function App() {
  const manager = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("manage") === "1";
  const bori = typeof window !== "undefined" && new URLSearchParams(window.location.search).get("bori") === "1" || typeof window !== "undefined" && new URLSearchParams(window.location.search).get("animals") === "1";
  const feedbackPreview=__DEV__&&typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('feedbackPreview')==='1';
  const focusDesign=typeof window!=='undefined'&&new URLSearchParams(window.location.search).get('focusDesign')==='1';
  return <SafeAreaProvider><ThemeProvider><MotionProvider>{feedbackPreview?<NavigationContainer><Stack.Navigator screenOptions={{headerShown:false}}><Stack.Screen name="Main" component={ExperienceFeedbackPreview}/></Stack.Navigator></NavigationContainer>:focusDesign?<FocusDesignGallery/>:bori ? <NavigationContainer><Stack.Navigator screenOptions={{ headerShown: false }}><Stack.Screen name="Main" component={BoriPreviewScreen} /></Stack.Navigator></NavigationContainer> : manager ? <DesktopDeckManager /> : <Preview />}</MotionProvider></ThemeProvider></SafeAreaProvider>;
}

