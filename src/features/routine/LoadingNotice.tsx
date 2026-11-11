import React, {useEffect, useState} from 'react';
import {ActivityIndicator, StyleProp, StyleSheet, View, ViewStyle} from 'react-native';
import {useTheme} from '../../theme/ThemeContext';
import {space} from '../../theme/tokens';
import {Copy} from './ui';

export type LoadingNoticeStatus = 'idle' | 'loading' | 'success' | 'error';
export type LoadingNoticeProps = {
  status: LoadingNoticeStatus;
  /** 짧은 실제 작업 설명. 확정되지 않은 진행률/남은 시간을 만들지 않는다. */
  label: string;
  /** 마운트된 채 가려지는 화면은 owner가 focus 상태를 전달한다. */
  active?: boolean;
  /** 깜빡임 방지용 표시 지연. Action의 즉시 busy 처리를 대신하지 않는다. */
  delayMs?: number;
  style?: StyleProp<ViewStyle>;
  testID?: string;
};

const DEFAULT_DELAY_MS = 200;

/** 요청을 소유하지 않는 탭 밖 로딩 leaf. 완료/실패/이탈 메시지는 owner가 처리한다. */
export function LoadingNotice({status, label, active = true, delayMs = DEFAULT_DELAY_MS, style, testID = 'loading-notice'}: LoadingNoticeProps) {
  const {colors} = useTheme();
  const description = label.trim() || '불러오는 중이에요';
  const delay = Number.isFinite(delayMs) && delayMs >= 0 ? delayMs : DEFAULT_DELAY_MS;
  const pending = status === 'loading' && active;
  const [revealed, setRevealed] = useState<{description: string; delay: number} | null>(null);

  useEffect(() => {
    setRevealed(null);
    if (!pending || delay === 0) return;
    const timer = setTimeout(() => setRevealed({description, delay}), delay);
    return () => clearTimeout(timer);
  }, [pending, delay, description]);

  // terminal/blur 상태는 effect를 기다리지 않고 숨긴다. 새 설명에는 옛 표시를 재사용하지 않는다.
  if (!pending || (delay !== 0 && (revealed?.description !== description || revealed.delay !== delay))) return null;

  return <View testID={testID} style={style} accessible accessibilityRole="progressbar"
    accessibilityLabel={description} accessibilityState={{busy: true}} aria-busy={true} accessibilityLiveRegion="polite">
    <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden={true}>
      <ActivityIndicator size="small" color={colors.primary} accessible={false}/>
      <Copy variant="caption" muted style={styles.description}>{description}</Copy>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  row: {flexDirection: 'row', alignItems: 'center', gap: space.xs, paddingVertical: space.sm},
  description: {flexShrink: 1},
});
