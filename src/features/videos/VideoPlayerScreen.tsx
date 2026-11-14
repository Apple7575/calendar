import React from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {EmptyState,Page} from '../routine/ui';

/** 영상 재생. 자리만 잡아 둔 화면이고 Task 9에서 바꾼다. */
export function VideoPlayerScreen(_props:NativeStackScreenProps<RootStackParamList,'VideoPlayer'>){
 return <Page title="영상 재생"><EmptyState title="아직 비어 있어요"/></Page>;
}
