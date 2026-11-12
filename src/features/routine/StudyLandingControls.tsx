import React,{useState} from 'react';
import {Pressable,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {control,radii,space} from '../../theme/tokens';
import {useTheme} from '../../theme/ThemeContext';
import {Choice,Copy,Icon} from './ui';
import {MenuRow} from './experience';
import {ExperienceModal as Modal} from './ExperienceModal';

export type StudySection='word'|'focus'|'speak'|'content';
const sections:Record<StudySection,{title:string;icon:React.ComponentProps<typeof Icon>['name']}>= {
 word:{title:'단어 공부',icon:'albums-outline'},
 focus:{title:'집중 공부',icon:'timer-outline'},
 speak:{title:'말하기',icon:'mic-outline'},
 content:{title:'콘텐츠',icon:'videocam-outline'},
};
/** Same header hierarchy under the shared Page/Segments; existing panels keep their primary CTA. */
export function StudySectionHeading({section,detail}:{section:StudySection;detail?:string}){
 const {colors:c}=useTheme(),item=sections[section];
 return <View style={{gap:space.xs}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:space.sm,flexWrap:'wrap'}}>
   <View accessibilityRole="header" style={{flex:1,minWidth:0,flexDirection:'row',alignItems:'center',gap:space.xs}}>
    <Icon name={item.icon} size={20} color={c.primary}/><View style={{flex:1,minWidth:0}}><Copy variant="section">{item.title}</Copy></View>
   </View>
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
  {pending?<Copy variant="caption" muted>필기 확인을 마친 뒤 주제를 바꿀 수 있어요.</Copy>:null}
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
export type StudyMenuItem={title:string;subtitle?:string;icon:React.ComponentProps<typeof Icon>['name'];onPress:()=>void};
/** #CT5DL/#3TB2P: deck management and the word settings rows live behind one header button beside the profile button. */
export function StudyWordMenu({items}:{items:readonly StudyMenuItem[]}){
 const {colors:c}=useTheme(),[open,setOpen]=useState(false);
 return <>
  <Pressable accessibilityRole="button" accessibilityLabel="단어장 관리" onPress={()=>setOpen(true)} style={{width:control.touch,height:control.touch,borderRadius:control.touch/2,backgroundColor:c.primarySoft,alignItems:'center',justifyContent:'center'}}><Icon name="albums-outline" size={21} color={c.primary}/></Pressable>
  {open?<StudyWordMenuSheet items={items} close={()=>setOpen(false)}/>:null}
 </>;
}
function StudyWordMenuSheet({items,close}:{items:readonly StudyMenuItem[];close:()=>void}){
 const {colors:c}=useTheme(),insets=useSafeAreaInsets();
 return <Modal supportedOrientations={['portrait','landscape']} visible transparent animationType="slide" onRequestClose={close}>
  <Pressable accessibilityRole="button" accessibilityLabel="단어장 관리 닫기" onPress={close} style={{flex:1,backgroundColor:'rgba(0,0,0,0.45)',justifyContent:'flex-end'}}>
   <Pressable accessible={false} style={{backgroundColor:c.card,borderTopLeftRadius:radii.card,borderTopRightRadius:radii.card,borderWidth:1,borderColor:c.border,paddingHorizontal:space.md,paddingTop:space.md,paddingBottom:space.md+insets.bottom,gap:space.xxs}}>
    <Copy variant="section">단어장 관리</Copy>
    {items.map(item=><MenuRow key={item.title} title={item.title} subtitle={item.subtitle} icon={item.icon} onPress={()=>{close();item.onPress();}}/>)}
   </Pressable>
  </Pressable>
 </Modal>;
}
