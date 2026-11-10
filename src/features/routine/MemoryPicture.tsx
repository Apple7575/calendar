import React from 'react';
import {View} from 'react-native';
import Svg, {Path, Rect} from 'react-native-svg';
import {MemoryPictureId, MEMORY_PICTURE_IDS} from '../../lib/lapseWords';
import {useTheme} from '../../theme/ThemeContext';

// BL-99: Rey's 12 pictures are 240x240 single-stroke SVGs that draw in currentColor.
// Put each picture's path data here (one string per id). Until Rey's files arrive, an id with no path draws a plain frame
// so the picker, the save and the card back can be checked without the art.
export const MEMORY_PICTURE_PATHS: Partial<Record<MemoryPictureId, string>> = {};

export const MEMORY_PICTURE_LABELS: Record<MemoryPictureId, string> = Object.fromEntries(
  MEMORY_PICTURE_IDS.map((id, i) => [id, `기억 그림 ${i + 1}`]),
) as Record<MemoryPictureId, string>;

export function MemoryPicture({id, size = 64, testID}: {id: MemoryPictureId; size?: number; testID?: string}) {
  const {colors: c} = useTheme();
  const path = MEMORY_PICTURE_PATHS[id];
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={MEMORY_PICTURE_LABELS[id]}
    style={{width: size, height: size, borderRadius: 14, borderWidth: 1, borderColor: c.primary, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center'}}>
    <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 240 240" color={c.text}>
      {path
        ? <Path d={path} fill="none" stroke="currentColor" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round"/>
        : <Rect x={40} y={40} width={160} height={160} rx={24} fill="none" stroke="currentColor" strokeWidth={8} strokeDasharray="16 14"/>}
    </Svg>
  </View>;
}
