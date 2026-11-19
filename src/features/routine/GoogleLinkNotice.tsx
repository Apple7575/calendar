import React from 'react';
import {useGoogleLinkedAt} from '../../hooks/useGoogleLinkedAt';
import {googleLinkStatus} from '../../lib/googleLinkReminder';
import {Notice} from './ui';

/** 오늘 탭 한 줄(11/19): 구글 연결이 24시간 안에 끊기거나 이미 끊겼을 때만 보인다. 누르면 다시 연결 화면(SettingsHub)으로. */
export function GoogleLinkNotice({onOpen,refreshKey,now}:{onOpen:()=>void;refreshKey?:unknown;now?:number}){
 const linkedAt=useGoogleLinkedAt(refreshKey);
 const status=googleLinkStatus(linkedAt,now??Date.now());
 if(status!=='soon'&&status!=='expired')return null;
 return <Notice tone="warning" actionLabel="다시 연결" onAction={onOpen}>{status==='expired'?'구글 연결이 끊겼어요':'구글 연결이 곧 끊겨요'}</Notice>;
}
