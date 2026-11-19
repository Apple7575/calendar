import React from 'react';
import {StyleSheet,Text,View} from 'react-native';
import type {ArchiveAttempt,ArchiveQuestion} from '../../../lib/speakingArchive';
import type {StructureCheckItem} from '../../../../supabase/functions/_shared/speakingGuides';
import type {RubySeg} from '../../../../supabase/functions/_shared/speakingRuby';
import {RubyText} from './RubyText';
import {FG,MUTED} from './SpeakingShell';
import {SectionHead} from './SpeakingRows';
import {SPEAKING_ACCENT} from './speakingTheme';

/**
 * 11/19(#SN4L5) 지난 기록에서도 코치가 준 것을 다시 본다: 보관함(archive.json)에 남은 것만 보여 준다(옛 기록은 없는 칸이 많다).
 * 모범답안(가이드 칸 이름 붙은 문단이면 문단으로), 고친 버전, 답 짜임 체크, 면접관이라면 한 줄.
 */
type RubyLevel=Parameters<typeof RubyText>[0]['level'];
const CHECK_MARK:Record<StructureCheckItem['state'],string>={yes:'✓',partial:'△',no:'✕'};
const CHECK_WORD:Record<StructureCheckItem['state'],string>={yes:'있음',partial:'조금',no:'없음'};
const CHECK_COLOR:Record<StructureCheckItem['state'],string>={yes:'#7AD68A',partial:'#FFCF5C',no:'#FF8A80'};

const body=(text:string,ruby:RubySeg[]|undefined,ja:boolean,level:RubyLevel,testID?:string)=>ja&&ruby?<RubyText testID={testID} segs={ruby} text={text} level={level} style={s.script}/>:<Text testID={testID} style={s.script}>{text}</Text>;

export function ModelAnswerSection({q,title,ja,level}:{q:ArchiveQuestion|undefined;title:string;ja:boolean;level:RubyLevel}){
 if(!q?.model)return null;
 return <View testID="archive-model">
  <SectionHead title={title}/>
  {q.parts?.length?q.parts.map((pt,i)=><View key={i} testID="model-part" style={{gap:3,marginBottom:10}}><Text style={s.partLabel}>{pt.label}</Text>{body(pt.text,pt.ruby,ja,level)}</View>)
  :body(q.model,q.modelRuby,ja,level)}
  {q.modelKo?<Text style={s.small}>{q.modelKo}</Text>:null}
 </View>;
}
export function ImprovedSection({t,title='고친 버전',ja,level}:{t:ArchiveAttempt|undefined;title?:string;ja:boolean;level:RubyLevel}){
 if(!t?.improved)return null;
 return <View testID="archive-improved">
  <SectionHead title={title}/>
  {body(t.improved,t.improvedRuby,ja,level)}
  {t.improvedKo?<Text style={s.small}>{t.improvedKo}</Text>:null}
 </View>;
}
/** 짜임 체크와 면접관(듣는 사람)이라면: 그 회차에 있을 때만. */
export function CoachChecks({t,listener}:{t:ArchiveAttempt;listener:boolean}){
 return <>
  {t.factCheck?.length?<View testID="archive-fact-check" style={s.card}><Text style={s.label}>원문과 다르게 기억한 것</Text>{t.factCheck.map((f,i)=><Text key={i} style={s.body}>{'· '+f}</Text>)}</View>:null}
  {t.structureCheck?.length?<View testID="archive-structure-check" style={s.card}>
   <Text style={s.label}>답 짜임 체크 · 이 주제 가이드 기준</Text>
   <View style={s.chk}>{t.structureCheck.map(x=><View key={x.label} accessible accessibilityLabel={x.label+' '+CHECK_WORD[x.state]} style={s.chkItem}><Text style={[s.chkText,{color:CHECK_COLOR[x.state]}]}>{CHECK_MARK[x.state]+' '+x.label}</Text></View>)}</View>
  </View>:null}
  {t.interviewerAsk?<View testID="archive-interviewer-ask" style={s.card}><Text style={s.label}>{listener?'듣는 사람이라면':'면접관이라면'}</Text><Text style={s.body}>{t.interviewerAsk}</Text></View>:null}
 </>;
}
const s=StyleSheet.create({
 script:{color:FG,fontSize:17,lineHeight:27,fontWeight:'600'},partLabel:{color:SPEAKING_ACCENT,fontSize:12,fontWeight:'700'},small:{color:MUTED,fontSize:13,fontWeight:'600'},
 card:{borderRadius:16,padding:14,backgroundColor:'#1C1C1E',gap:4,marginTop:8},label:{color:MUTED,fontSize:12,fontWeight:'700'},body:{color:FG,fontSize:15,lineHeight:22},
 chk:{flexDirection:'row',flexWrap:'wrap',gap:6,marginTop:4},chkItem:{paddingHorizontal:9,paddingVertical:4,borderRadius:10,backgroundColor:'rgba(255,255,255,0.08)'},chkText:{fontSize:12.5,fontWeight:'600'},
});
