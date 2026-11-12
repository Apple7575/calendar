import React from 'react';
import {View} from 'react-native';
import {space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {Choice,Copy,Icon,Link} from './ui';

export type StudySection='word'|'focus'|'speak'|'content';
const sections:Record<StudySection,{title:string;icon:React.ComponentProps<typeof Icon>['name']}>= {
 word:{title:'단어 공부',icon:'albums-outline'},
 focus:{title:'집중 공부',icon:'timer-outline'},
 speak:{title:'말하기',icon:'mic-outline'},
 content:{title:'콘텐츠',icon:'videocam-outline'},
};
/** Same header hierarchy under the shared Page/Segments; existing panels keep their primary CTA. */
export function StudySectionHeading({section,detail,onManageDecks}:{section:StudySection;detail?:string;onManageDecks?:()=>void}){
 const {colors:c}=useTheme(),item=sections[section];
 return <View style={{gap:space.xs}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:space.sm,flexWrap:'wrap'}}>
   <View accessibilityRole="header" style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:space.xs}}>
    <Icon name={item.icon} size={20} color={c.primary}/><View style={{flex:1,minWidth:0}}><Copy variant="section">{item.title}</Copy></View>
   </View>
   {onManageDecks?<Link label="단어장 관리" onPress={onManageDecks}/>:null}
  </View>
  {detail?<Copy variant="caption" muted>{detail}</Copy>:null}
 </View>;
}
/** Existing book-study subjects only: choosing enters the guarded preparation flow, never writes. */
export function FocusSubjectChoices({subjects,currentSubject,disabled,onChoose,pending=false}:{subjects:readonly string[];currentSubject?:string;disabled:boolean;pending?:boolean;onChoose:(subject:string)=>void}){
 return <View style={{gap:space.xs}}>
  <Copy variant="label">공부 주제</Copy>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:space.xs}}>
   {subjects.map(subject=><Choice key={subject} label={subject} accessibilityLabel={`${subject} 집중 공부 준비`} selected={currentSubject===subject} disabled={disabled} onPress={()=>onChoose(subject)}/>)}
  </View>
  <Copy variant="caption" muted>{pending?'필기 확인을 마친 뒤 주제를 바꿀 수 있어요.':'고르면 공부 준비 화면으로 이동해요. 진행 중인 공부는 확인 후에만 바뀌어요.'}</Copy>
 </View>;
}
export function WordDeckChoices({decks,selected,onChoose,disabled}:{decks:readonly {id:string;name:string}[];selected?:string;disabled:boolean;onChoose:(deckId:string|undefined)=>void}){
 if(!decks.length)return null;
 return <View style={{gap:space.xs}}>
  <Copy variant="label">단어장</Copy>
  <View style={{flexDirection:'row',flexWrap:'wrap',gap:space.xs}}>
   <Choice label="전체 단어장" accessibilityLabel="전체 단어장 선택" selected={selected===undefined} disabled={disabled} onPress={()=>onChoose(undefined)}/>
   {decks.map(deck=><Choice key={deck.id} label={deck.name} accessibilityLabel={`${deck.name} 선택`} selected={selected===deck.id} disabled={disabled} onPress={()=>onChoose(deck.id)}/>)}
  </View>
 </View>;
}
