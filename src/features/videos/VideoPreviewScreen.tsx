import React from 'react';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {EmptyState,Page} from '../routine/ui';

/** 영상 미리보기. 자리만 잡아 둔 화면이고 Task 7에서 바꾼다. */
export function VideoPreviewScreen(_props:NativeStackScreenProps<RootStackParamList,'VideoPreview'>){
 return <Page title="영상 미리보기"><EmptyState title="아직 비어 있어요"/></Page>;
}
