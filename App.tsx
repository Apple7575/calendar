import {
  createNavigationContainerRef,
  DarkTheme as NavDark,
  DefaultTheme as NavLight,
  NavigationContainer,
} from "@react-navigation/native";
import * as Notifications from "expo-notifications";
import { StatusBar } from "expo-status-bar";
import React, { useEffect } from "react";
import { Linking } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { holdAppLink } from "./src/lib/appLink";
import { noteScreen } from "./src/lib/trail";
import { setupNotificationHandler, topUpMomentReminders } from "./src/lib/notifications";
import { RootNavigator } from "./src/navigation/RootNavigator";
import { RootStackParamList } from "./src/navigation/types";
import { ThemeProvider, useTheme } from "./src/theme/ThemeContext";
import { MotionProvider } from "./src/features/routine/motion";

setupNotificationHandler();

const navigationRef = createNavigationContainerRef<RootStackParamList>();

function ThemedApp() {
  const t = useTheme();
  const lastNotification = Notifications.useLastNotificationResponse();

  // "순간 찍기" 알림 탭 → 카메라 열기 (로그인 전이면 조용히 무시)
  useEffect(() => {
    const screen = lastNotification?.notification.request.content.data?.screen as
      | string
      | undefined;
    if (screen && navigationRef.isReady()) {
      try {
        // 알림 data.screen으로 지정된 화면 열기 (Camera, WeeklyReview 등)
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

  const base = t.isDark ? NavDark : NavLight;
  const navTheme = {
    ...base,
    colors: {
      ...base.colors,
      primary: t.colors.primary,
      background: t.colors.background,
      card: t.colors.background,
      text: t.colors.text,
      border: t.colors.border,
    },
  };
  return (
    <NavigationContainer
      ref={navigationRef}
      theme={navTheme}
      // BL-31 "이상해요": 화면 이름만 메모리에 남긴다(params·글 없음, 저장·전송 없음).
      onReady={() => noteScreen(navigationRef.getCurrentRoute()?.name)}
      onStateChange={() => noteScreen(navigationRef.getCurrentRoute()?.name)}
    >
      <StatusBar style={t.statusBar} />
      <RootNavigator />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <MotionProvider><ThemedApp /></MotionProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
