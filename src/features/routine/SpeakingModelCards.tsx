import React from 'react';
import {View} from 'react-native';
import type {ArchiveAttempt} from '../../lib/speakingArchive';
import {space} from '../../theme/tokens';
import {Action,CardView,Copy,Link,LoadingState} from './ui';
import {READ_ALOUD_LABEL,type ReadAloudKind} from './SpeakingReadAloud';

const SCORE_NAMES=[['content','내용'],['structure','구조'],['delivery','전달력']] as const;

/** Under the AI reply: comparison with last time, scores, my answer improved, and the fixed model answer. */
export function SpeakingModelCards({attempt,model,modelBusy,onRetryModel,credited,onRead,disabled}:{attempt?:ArchiveAttempt;model?:{text:string;ko?:string};modelBusy:boolean;onRetryModel?:()=>void;credited:Partial<Record<ReadAloudKind,boolean>>;onRead?:(kind:ReadAloudKind,text:string,ko?:string)=>void;disabled:boolean}){
 const read=(kind:ReadAloudKind,text:string,ko?:string)=><View style={{gap:space.xxs}}>
  {onRead?<Action compact secondary icon="mic-outline" label="소리 내어 따라 읽기" accessibilityLabel={(kind==='improved'?'고친 버전':'모범답안')+' 소리 내어 따라 읽기'} disabled={disabled} onPress={()=>onRead(kind,text,ko)}/>:null}
  {attempt?.readAloud?.[kind]!==undefined||credited[kind]?<Copy variant="caption" muted>{[attempt?.readAloud?.[kind]!==undefined?'따라 읽기 '+attempt.readAloud[kind]+'%':'',credited[kind]?'이번 회차 글자는 인정됐어요':''].filter(Boolean).join(' · ')}</Copy>:null}
 </View>;
 const s=attempt?.scores;
 return <>
  {attempt?.progress?<CardView><Copy variant="label">지난번과 비교</Copy><Copy>{attempt.progress}</Copy></CardView>:null}
  {s?<CardView><Copy variant="label">점수</Copy><View style={{flexDirection:'row',gap:space.md}}>{SCORE_NAMES.map(([k,name])=><View key={k} style={{flex:1}}><Copy variant="caption" muted>{name}</Copy><Copy variant="heading">{s[k]+'/5'}</Copy></View>)}</View></CardView>:null}
  {attempt?.improved?<CardView><Copy variant="label">{READ_ALOUD_LABEL.improved}</Copy><Copy>{attempt.improved}</Copy>{attempt.improvedKo?<Copy variant="caption" muted>{attempt.improvedKo}</Copy>:null}{read('improved',attempt.improved,attempt.improvedKo)}</CardView>:null}
  {model?<CardView><Copy variant="label">{READ_ALOUD_LABEL.model}</Copy><Copy>{model.text}</Copy>{model.ko?<Copy variant="caption" muted>{model.ko}</Copy>:null}{read('model',model.text,model.ko)}</CardView>
   :modelBusy?<LoadingState label="모범답안을 받고 있어요"/>
   :onRetryModel?<CardView><Copy variant="caption" muted>모범답안을 아직 받지 못했어요.</Copy><Link label="모범답안 다시 받기" disabled={disabled||modelBusy} onPress={onRetryModel}/></CardView>:null}
 </>;
}
