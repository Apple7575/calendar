import React,{type ReactNode} from 'react';
import {View} from 'react-native';
import {koreanTitle} from '../../theme/tokens';
import {Action,CardView,Copy,Notice,Page} from './ui';

export type ReadAloudKind='improved'|'model';
export const READ_ALOUD_LABEL:Record<ReadAloudKind,string>={improved:'내 답을 고친 버전',model:'모범답안'};
const LIVE_CHARS=600;

/** Reading the improved or model answer out loud. Not recorded; it pays once per kind per session. */
export function SpeakingReadAloud({kind,source,sourceKo,heard,credited,busy,right,onDone}:{kind:ReadAloudKind;source:string;sourceKo?:string;heard:string;credited:boolean;busy:boolean;right?:ReactNode;onDone:()=>void}){
 return <Page title="소리 내어 따라 읽기" right={right} footer={<Action label="다 읽었어요" disabled={busy} onPress={onDone}/>}>
  <CardView><Copy variant="caption" muted>{READ_ALOUD_LABEL[kind]}</Copy><Copy {...koreanTitle.props} variant="section" style={koreanTitle.style}>{source}</Copy>{sourceKo?<Copy variant="caption" muted>{sourceKo}</Copy>:null}</CardView>
  {credited?<Notice tone="info">이번 회차에서 이미 인정됐어요. 읽기 연습은 계속할 수 있어요.</Notice>:null}
  <CardView><Copy variant="label">듣고 있어요</Copy><View testID="speaking-read-text"><Copy>{heard?(heard.length>LIVE_CHARS?'… '+heard.slice(-LIVE_CHARS):heard):'읽으면 여기에 글자로 나와요.'}</Copy></View></CardView>
 </Page>;
}
