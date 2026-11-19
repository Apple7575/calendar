// 시안 5 오른쪽: 공부 마치기를 한 번 눌렀을 때 아래에서 올라오는 시트. 모양만 바뀌고 규칙은 그대로다:
// 두 번 눌러야 마침(useQuitConfirm), 저절로 닫히는 시간·하루 질문(useQuitConfirm·NudgeToast), 벌점 계산(focusPenalty), 3분만 더(threeMore).
import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import {QUIT_PENALTY} from '../../../lib/focusPenalty';
import {FOCUS_RED_TEXT,FocusPill,FocusSheet,MUTED} from './FocusGlass';

/** "벌점 10분·1,000원" → "벌점 10분 · 1,000원" (penaltyLabel 글을 시트에서만 띄어 쓴다). */
export const sheetPenalty=(label:string)=>label.replace(/·/g,' · ');
/** 7분 42초 · 42초 · 1시간 3분. */
export const studiedLabel=(seconds:number)=>{const n=Math.max(0,Math.floor(seconds)),h=Math.floor(n/3600),m=Math.floor(n%3600/60),sec=n%60;return h?h+'시간 '+m+'분':m?m+'분 '+sec+'초':sec+'초';};

export function QuitSheet({open,penalty,studied,offerThreeMore,onThreeMore,onStay,onClose,onQuit}:{open:boolean;/** penaltyLabel 글. 비어 있으면 시트가 열리지 않는다(useQuitConfirm). */penalty:string;/** 이번 공부에서 공부한 초 */studied?:number;offerThreeMore:boolean;onThreeMore:()=>void;onStay:()=>void;onClose:()=>void;onQuit:()=>void}){
 return <FocusSheet open={open} onClose={onClose} label="공부 마치기 확인" title="정말 공부를 마칠까요?" testID="quit-sheet">
  <Text style={s.cap}>{'지금 마치면 이번 공부는 여기까지예요.'+(studied&&studied>0?' '+studiedLabel(studied)+' 공부했어요.':'')}</Text>
  <View testID="quit-sheet-penalty" style={s.pen}>
   <Text style={s.penText}>{sheetPenalty(penalty)}</Text>
   <Text style={s.penNote}>{`공부를 시작하고 ${Math.round(QUIT_PENALTY.freeSeconds/60)}분 안에 마치면 벌점이 없어요`}</Text>
  </View>
  {offerThreeMore?<FocusPill big tone="accent" text="3분만 더 하고 마치기 · 벌점 없음" label="3분만 더 공부하고 벌점 없이 마치기, 하루 한 번" onPress={onThreeMore}/>:null}
  <FocusPill big tone="glass" text="계속 공부" onPress={onStay}/>
  <FocusPill big tone="redline" testID="quit-sheet-confirm" text="한 번 더 누르면 마쳐요" label={'한 번 더 누르면 마쳐요, '+penalty} onPress={onQuit}/>
 </FocusSheet>;
}
const s=StyleSheet.create({
 cap:{color:MUTED,fontSize:13,lineHeight:19},
 pen:{borderRadius:12,paddingVertical:9,paddingHorizontal:12,backgroundColor:'rgba(255,105,97,0.14)',gap:2},
 penText:{color:FOCUS_RED_TEXT,fontSize:15,fontWeight:'800'},penNote:{color:MUTED,fontSize:11.5},
});
