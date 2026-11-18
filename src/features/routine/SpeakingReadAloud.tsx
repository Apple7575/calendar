import React,{useMemo,useState} from 'react';
import {ScrollView,StyleSheet,Text} from 'react-native';
import {mixHex} from './radio/ArtBackdrop';
import {ControlRow,DockTimes,MainButton,MUTED,RewardSteps,SessionDock,SessionTopCard,SideButton,SpeakingShell} from './speaking/SpeakingShell';
import {SPEAKING_ACCENT} from './speaking/speakingTheme';
import {readAloudMarks,readPieces} from './speaking/readAloudWords';
import {RubyText} from './speaking/RubyText';
import type {FuriganaLevel,RubySeg} from '../../../supabase/functions/_shared/speakingRuby';

export type ReadAloudKind='improved'|'model';
export const READ_ALOUD_LABEL:Record<ReadAloudKind,string>={improved:'내 답을 고친 버전',model:'모범답안'};
/** 따라 읽기 배경: 포인트색 톤. */
export const READ_TINT=mixHex(SPEAKING_ACCENT,'#141416',.6);

/**
 * 6. 소리 내어 따라 읽기(노래방): 원문만 크게, 읽은 만큼 흰색. 녹음하지 않고, 회차마다 종류별로 한 번만 인정한다.
 * 11/18 읽은 자리는 단어 단위로 맞춘다(readAloudMarks): 맞은 단어만 흰색, 빠뜨린 단어는 회색, "[내 경험: …]" 칸은 하늘색(내 이야기로 바꿔 말하는 자리, %에서 뺌).
 */
export function SpeakingReadAloud({kind,source,sourceKo,ruby,level='hard',heard,credited,busy,cover,topicTitle,onDone,onRestart}:{kind:ReadAloudKind;source:string;sourceKo?:string;/** 11/16 일본어 요미가나(보이기만, 판정은 원문 글) */ruby?:RubySeg[];level?:FuriganaLevel;heard:string;credited:boolean;busy:boolean;cover:string;topicTitle:string;onDone:()=>void;onRestart:()=>void}){
 const [showKo,setShowKo]=useState(true);
 const marks=useMemo(()=>readAloudMarks(source,heard),[source,heard]),pct=marks.pct;
 const pieces=useMemo(()=>readPieces(source,marks),[source,marks]),upTo=marks.read.length?marks.read[marks.read.length-1][1]:0;
 return <SpeakingShell cover={cover} tint={READ_TINT}>
  <SessionTopCard cover={cover} title={READ_ALOUD_LABEL[kind]} sub={'따라 읽기 · '+topicTitle} closeLabel="따라 읽기 마치기" onClose={onDone}/>
  <ScrollView style={s.body} contentContainerStyle={{paddingVertical:18}} showsVerticalScrollIndicator={false}>
   {ruby?<RubyText testID="speaking-read-text" segs={ruby} text={source} level={level} style={s.text} progress={{upTo,color:'#FFFFFF'}}/>
   :<Text testID="speaking-read-text" accessibilityLabel={source} lineBreakStrategyIOS="hangul-word" style={s.text}>
    {pieces.map((p,i)=><Text key={i} style={p.kind==='read'?s.read:p.kind==='slot'?s.slot:undefined}>{p.text}</Text>)}
   </Text>}
   {marks.slots.length?<Text testID="speaking-read-slot-hint" style={s.hint}>하늘색 [ ] 칸은 내 이야기로 바꿔 말해요. 읽은 %에는 들어가지 않아요.</Text>:null}
   {sourceKo&&showKo?<Text style={s.ko}>{sourceKo}</Text>:null}
  </ScrollView>
  <SessionDock>
   <RewardSteps cells={[pct/100]} label={'따라 읽기 '+pct+'%'}/>
   <DockTimes left={pct+'% 읽었어요'} right={credited?'이번 회차에서 이미 인정됐어요':'한 번만 인정 · 이번 회차 처음'}/>
   <ControlRow left={<SideButton icon="refresh" text="처음부터" disabled={busy} onPress={onRestart}/>}
    center={<MainButton tone="rec" icon="square" text="다 읽었어요" disabled={busy} onPress={onDone}/>}
    right={sourceKo?<SideButton iconText="Aa" text="보기" label={showKo?'한글 뜻 숨기기':'한글 뜻 보기'} onPress={()=>setShowKo(v=>!v)}/>:undefined}/>
  </SessionDock>
 </SpeakingShell>;
}
const s=StyleSheet.create({
 body:{flex:1},
 text:{color:'rgba(255,255,255,0.32)',fontSize:19,lineHeight:30,fontWeight:'700'},read:{color:'#FFFFFF'},slot:{color:SPEAKING_ACCENT},
 hint:{color:MUTED,fontSize:13,lineHeight:19,marginTop:12},
 ko:{color:MUTED,fontSize:14,lineHeight:21,marginTop:14},
});
