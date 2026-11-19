import React,{useState} from 'react';
import {Pressable,StyleSheet,Switch,Text,View} from 'react-native';
import type {FuriganaLevel} from '../../../../supabase/functions/_shared/speakingRuby';
import {GlassPopover,usePopoverAnchor} from '../radio/GlassPopover';
import {FG,MUTED,PopRow,SideButton} from './SpeakingShell';
import {SPEAKING_ACCENT} from './speakingTheme';
import {aiStatusLines,useSpeakingAiStatus} from '../../../lib/speakingAiStatus';

export const FURIGANA_LABEL:Record<FuriganaLevel,string>={off:'끄기',hard:'어려운 한자만',all:'모든 한자'};
const LEVELS:FuriganaLevel[]=['off','hard','all'];

/** 요미가나 세 단계 고르기(⋯ 메뉴·말하기 설정). */
export function FuriganaPicker({level,onChange,disabled=false}:{level:FuriganaLevel;onChange:(l:FuriganaLevel)=>void;disabled?:boolean}){
 return <View accessibilityRole="radiogroup" style={s.seg}>{LEVELS.map(l=>{const on=l===level;
  return <Pressable key={l} accessibilityRole="radio" accessibilityLabel={'요미가나 '+FURIGANA_LABEL[l]} accessibilityState={{checked:on,disabled}} disabled={disabled} onPress={disabled?undefined:()=>onChange(l)} style={[s.segItem,on?s.segOn:null]}>
   <Text numberOfLines={1} style={[s.segText,on?{color:FG,fontWeight:'700'}:null]}>{FURIGANA_LABEL[l]}</Text>
  </Pressable>})}</View>;
}

function SwitchRow({label,value,onChange}:{label:string;value:boolean;onChange:(on:boolean)=>void}){
 return <View style={s.row}><Text style={s.rowText}>{label}</Text><Switch testID={label} accessibilityLabel={label} value={value} onValueChange={onChange} trackColor={{true:SPEAKING_ACCENT,false:'rgba(120,120,128,0.4)'}}/></View>;
}

export type QuestionMenuProps={
 chips:boolean;onChips:(on:boolean)=>void;
 read:boolean;onRead:(on:boolean)=>void;
 /** 일본어 주제만 */furigana?:{level:FuriganaLevel;onChange:(l:FuriganaLevel)=>void};
 onGuide:()=>void;
 /** AI 주제만: 질문 범위 바꾸기(sub: 지금 범위) */scope?:{sub:string;onPress:()=>void};
 help:string[];
 /** 11/19 #CJ6Y5 말 대신 키보드로 답 적기(질문이 있을 때만) */type?:{onPress:()=>void;disabled?:boolean};
 /** 11/19 #QW5ZK 마지막 AI 연결 결과 보기 */aiStatus?:boolean;
};
/** 11/19 #QW5ZK 마지막 AI 호출 결과(이 폰 기록). 확인용 요청은 보내지 않는다(AI 비용). */
export function AiStatusView(){
 const v=aiStatusLines(useSpeakingAiStatus());
 const color=v.ok===null?MUTED:v.ok?'#7AD68A':'#FF8A80';
 return <View testID="ai-status" style={{padding:16,gap:6}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:8}}><View style={{width:9,height:9,borderRadius:5,backgroundColor:color}}/><Text style={s.rowText}>{v.title}</Text></View>
  {v.lines.map((l,i)=><Text key={i} selectable style={s.help}>{l}</Text>)}
  <Text style={[s.help,{color:MUTED,fontSize:12.5}]}>마지막으로 AI를 부른 결과예요. 확인하려고 따로 부르지는 않아요(AI 횟수·비용이 들어요).</Text>
 </View>;
}
/**
 * 11/16 질문 화면 오른쪽 ⋯ "더 보기"(시안 5번 B안, 예전 ⓘ 도움말 자리): 짜임 칩 보이기 · 질문 읽어 주기 · 요미가나(일본어) ·
 * 답 가이드 보기 · 질문 범위 바꾸기(AI 주제) · 말하기 도움말(예전 ⓘ 글). 11/19: 키보드로 입력 · AI 연결 상태.
 */
export function QuestionMoreButton(p:QuestionMenuProps){
 const {ref,open,anchor,show,close}=usePopoverAnchor(),[help,setHelp]=useState<false|'help'|'ai'>(false);
 const then=(fn:()=>void)=>()=>{close();fn()};
 return <>
  <View ref={ref} collapsable={false}><SideButton icon="ellipsis-horizontal" text="더 보기" label="질문 메뉴" onPress={()=>{setHelp(false);show()}}/></View>
  <GlassPopover open={open} onClose={close} anchor={anchor} place="above" align="right" width={276} height={help?240:(p.furigana?330:260)+(p.type?48:0)+(p.aiStatus?48:0)} label="질문 메뉴">
   {help==='ai'?<AiStatusView/>
   :help?<View style={{padding:16,gap:8}}>{p.help.map(l=><Text key={l} style={s.help}>{l}</Text>)}</View>
   :<View style={{paddingVertical:6}}>
    <SwitchRow label="짜임 칩 보이기" value={p.chips} onChange={p.onChips}/>
    <SwitchRow label="질문 읽어 주기" value={p.read} onChange={p.onRead}/>
    {p.furigana?<View style={[s.row,{flexDirection:'column',alignItems:'stretch',gap:8}]}><Text style={s.rowText}>요미가나</Text><FuriganaPicker level={p.furigana.level} onChange={p.furigana.onChange}/></View>:null}
    {p.type?<PopRow label="키보드로 입력" sub="소리 내어 말하기 어려울 때" icon="create-outline" disabled={p.type.disabled} onPress={then(p.type.onPress)}/>:null}
    <PopRow label="답 가이드 보기" icon="chevron-forward" onPress={then(p.onGuide)}/>
    {p.scope?<PopRow label="질문 범위 바꾸기" sub={p.scope.sub||'전체'} icon="chevron-forward" onPress={then(p.scope.onPress)}/>:null}
    {p.aiStatus?<PopRow label="AI 연결 상태" icon="pulse-outline" onPress={()=>setHelp('ai')}/>:null}
    <PopRow label="말하기 도움말" icon="information-circle-outline" onPress={()=>setHelp('help')}/>
   </View>}
  </GlassPopover>
 </>;
}
const s=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:10,minHeight:48,paddingHorizontal:16,paddingVertical:6,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'rgba(255,255,255,0.12)'},
 rowText:{color:FG,fontSize:15,fontWeight:'600'},help:{color:FG,fontSize:14,lineHeight:20},
 seg:{flexDirection:'row',borderRadius:10,padding:2,backgroundColor:'rgba(118,118,128,0.24)'},segItem:{flex:1,alignItems:'center',justifyContent:'center',minHeight:34,borderRadius:8,paddingHorizontal:2},segOn:{backgroundColor:'rgba(255,255,255,0.2)'},segText:{color:MUTED,fontSize:12.5},
});
