import {
  createNavigationContainerRef,
  DarkTheme as NavDark,
  DefaultTheme as NavLight,
  NavigationContainer,
} from "@react-navigation/native";
import * as Notifications from "expo-notifications";
import { notificationScreen } from "./src/lib/notificationRoute";
import { StatusBar } from "expo-status-bar";
import React, { useEffect, useMemo, useState } from "react";
import { AppState, Linking, Pressable, Text, View } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { holdAppLink } from "./src/lib/appLink";
import { pruneDeskPhoto } from "./src/lib/deskPhoto";
import { noteScreen } from "./src/lib/trail";
import { setupNotificationHandler, topUpMomentReminders } from "./src/lib/notifications";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { RootStackParamList } from "./src/navigation/types";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";
import { MotionProvider } from "./src/features/routine/motion";
import { FeatureBoundary } from "./src/features/routine/FeatureBoundary";
import { StrangeHost } from "./src/features/routine/StrangeHost";
import { installErrorReport } from "./src/lib/errorReport";

setupNotificationHandler();
// BL-25 ④: 칸막이·전역 오류·지난번 비정상 종료를 기기에 한 줄씩 모은다(서버로 보내기는 아직 꺼져 있음).
installErrorReport();

const navigationRef = createNavigationContainerRef<RootStackParamList>();

function ThemedApp() {
  const t = useTheme();
  const lastNotification = Notifications.useLastNotificationResponse();
  // BL-41: 지금 route 이름(이상해요 처음 안내를 오늘 탭에서 한 번 띄우려고)
  const [screen, setScreen] = useState<string | null>(null);
  const seeScreen = () => {
    const name = navigationRef.getCurrentRoute()?.name ?? null;
    noteScreen(name);
    setScreen(name);
  };

  // 알림 탭 → 허용 목록 4개 화면만 연다(BL-04: Camera·WeeklyReview·NightReflection·FocusTimer).
  // 목록 밖·빈 값·이상한 값은 앱만 열고 아무 데도 가지 않는다. 화면만 열고 아무것도 시작하지 않는다.
  useEffect(() => {
    const screen = notificationScreen(lastNotification?.notification.request.content.data);
    if (screen && navigationRef.isReady()) {
      try {
        (navigationRef as unknown as { navigate: (s: string) => void }).navigate(screen);
      } catch {
        // 로그인 게이트 등으로 라우트가 없으면 무시
      }
    }
  }, [lastNotification]);

  // S2-08 제어 센터 "집중 시작" 버튼(calendarapp://focus)과 BL-27 화면 링크(diary·today·routine).
  // 여기서는 받아 두기만 하고, 로그인·데이터·내비게이션이 준비되면 FocusLinkOpener·ScreenLinkOpener가 화면을 연다.
  useEffect(() => {
    void Linking.getInitialURL().then(holdAppLink).catch(() => {});
    const sub = Linking.addEventListener("url", ({ url }) => holdAppLink(url));
    return () => sub.remove();
  }, []);

  // 순간 찍기 알림 7일치 예약 유지 (꺼져 있으면 no-op)
  useEffect(() => {
    void topUpMomentReminders();
  }, []);

  // BL-81: 내일 첫 장면 사진은 찍고 이틀째 앱을 열면 지운다(쓴 사진·안 쓴 사진 같은 규칙, Sophie 11/9).
  useEffect(() => {
    pruneDeskPhoto();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") pruneDeskPhoto();
    });
    return () => sub.remove();
  }, []);

  // BL-134: 탭을 옮길 때마다 screen 상태가 바뀌어 여기가 다시 그려진다. 테마 객체와 화면 묶음은 그대로 둬서 아래 전체가 따라 그려지지 않게 한다.
  const base = t.isDark ? NavDark : NavLight;
  const navTheme = useMemo(() => ({
    ...base,
    colors: {
      ...base.colors,
      primary: t.colors.primary,
      background: t.colors.background,
      card: t.colors.background,
      text: t.colors.text,
      border: t.colors.border,
    },
  }), [base, t.colors.primary, t.colors.background, t.colors.text, t.colors.border]);
  const routes = useMemo(() => <RootNavigator />, []);
  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      // BL-31 "이상해요": 화면 이름만 메모리에 남긴다(params·글 없음, 저장·전송 없음).
      onReady={seeScreen}
      onStateChange={seeScreen}
    >
      <StatusBar style={t.statusBar} />
      <StrangeHost screen={screen} navigate={(route) => { if (navigationRef.isReady()) navigationRef.navigate(route); }}>
        {routes}
      </StrangeHost>
    </NavigationContainer>
  );
}

// BL-25 마지막 안전망: 탭·화면 칸막이도 못 막은 오류. 다른 부품에 기대지 않고 글자와 버튼만 그린다.
function AppRest({ retry }: { retry: () => void }) {
  const t = useTheme();
  return (
    <View style={{ flex: 1, justifyContent: "center", padding: 24, gap: 16, backgroundColor: t.colors.background }}>
      <Text style={{ fontSize: 20, fontWeight: "700", color: t.colors.text }}>앱이 잠시 쉬어요</Text>
      <Text style={{ fontSize: 15, color: t.colors.text }}>기록은 저장돼 있어요. 다시 해 보거나, 앱을 완전히 닫고 다시 열어 주세요.</Text>
      <Pressable accessibilityRole="button" onPress={retry} style={{ padding: 14, borderRadius: 12, backgroundColor: t.colors.primary, alignItems: "center" }}>
        <Text style={{ color: "#fff", fontWeight: "700" }}>다시 해 보기</Text>
      </Pressable>
    </View>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <MotionProvider><FeatureBoundary name="app" fallback={(retry) => <AppRest retry={retry} />}><ThemedApp /></FeatureBoundary></MotionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
