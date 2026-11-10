import React from 'react';
import {View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {MemoryPictureId, MEMORY_PICTURE_IDS} from '../../lib/lapseWords';
import {MEMORY_PICTURE_ART} from './memoryPictureArt';
import {useTheme} from '../../theme/ThemeContext';

export const MEMORY_PICTURE_LABELS = Object.fromEntries(MEMORY_PICTURE_IDS.map(id => [id, MEMORY_PICTURE_ART[id].label])) as Record<MemoryPictureId, string>;

export function MemoryPicture({id, size = 64, testID}: {id: MemoryPictureId; size?: number; testID?: string}) {
  const {colors: c} = useTheme();
  const path = MEMORY_PICTURE_ART[id]?.d;
  return <View testID={testID} accessible accessibilityRole="image" accessibilityLabel={`기억 그림 ${MEMORY_PICTURE_LABELS[id]}`}
    style={{width: size, height: size, borderRadius: 14, borderWidth: 1, borderColor: c.primary, backgroundColor: c.primarySoft, alignItems: 'center', justifyContent: 'center'}}>
    <Svg width={size * 0.72} height={size * 0.72} viewBox="0 0 240 240" color={c.text}>
      <Path d={path} fill="none" stroke="currentColor" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round"/>
    </Svg>
  </View>;
}
