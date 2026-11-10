import React from 'react';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {albumView,isAlbumSunday,weekStart} from '../../lib/friendAlbum';
import type {RootStackParamList} from '../../navigation/types';
import {useRoutine} from './RoutineProvider';
import {Notice} from './ui';

function OpenAlbumNotice(){
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 return <Notice tone="success" actionLabel="앨범 보기" onAction={()=>nav.navigate('FriendAlbum')}>이번 주 친구 앨범이 모였어요</Notice>;
}
/** 밤 돌아보기 '오늘 하루' 아래. 일요일 밤에만, 이번 주 장면이 있을 때만. */
export function AlbumSundayNotice(){
 const {data,dayKey}=useRoutine();
 return isAlbumSunday(dayKey)&&albumView(data,weekStart(dayKey)).scenes.length?<OpenAlbumNotice/>:null;
}
