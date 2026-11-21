import React,{useContext} from 'react';
import {CharacterPeek} from './ui';
import {HomeBookmarkPresentation} from './HomeBookmarkPresentation';
import {HOME_CAT} from '../../lib/homeNowCard';

/** HOME_CAT marks the home friend's place on the home cards: it shows the 홈 friend chosen in settings. */
/** 11/19 디자인 기준: 오늘 홈 '지금 할 일' 카드(compact) 안에는 친구 그림을 그리지 않는다. 축하 화면의 친구는 그대로다. */
export function HomeBookmarkFriend(given:React.ComponentProps<typeof CharacterPeek>){
 const props=given.character===HOME_CAT&&!given.scene?{...given,character:undefined,scene:'home' as const}:given;
 const {compact}=useContext(HomeBookmarkPresentation);
 if(compact)return null;
 return <CharacterPeek {...props}/>;
}
