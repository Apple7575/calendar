import React,{useEffect,useRef,useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {GlassFill} from './radio/GlassPopover';
import {ExperienceModal as Modal} from './ExperienceModal';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Ionicons} from '@expo/vector-icons';
import * as Crypto from 'expo-crypto';
import {PARKING_TEXT_MAX,addParking,openParking,parkingCardLines,PARKING_CARD_LINES,removeParking,startFreshParking,toggleParking,type ParkingNote} from '../../lib/focusParking';
import {loadParking,parkingNotes,subscribeParking,updateParking} from '../../lib/focusParkingStore';
import {tapLight} from '../../lib/haptics';
import {useShowcase} from '../../lib/showcase';
import {control,radii,space,type} from '../../theme/tokens';
import {focusTheme,overtimeTheme} from '../../theme/themes';
import {useTheme} from '../../theme/ThemeContext';
import type {FocusMenuColors} from './FocusMenu';
import {CardView,Copy,Link} from './ui';
import {InfoTip} from './InfoTip';

/**
 * BL-80 (#61, design/focus-parking): a thought that comes up while focusing is parked as one line from the ⋯ menu.
 * The timer keeps running. The list is seen only when the rest button is pressed (decision #64) and on the study tab afterwards.
 */
export function useParkingNotes():ParkingNote[]{
 const [list,setList]=useState<ParkingNote[]>(parkingNotes());
 useEffect(()=>{const off=subscribeParking(setList);void loadParking().then(setList,()=>{});return off;},[]);
 return list;
}

export const focusCardWidth=(screenWidth:number)=>Math.min(340,screenWidth-space.md*2);

/** 11/16 시안 5: 타이머 ⋯ 메뉴·적어 둔 것 카드는 말하기·라디오와 같은 글래스 작은 창(어두운 흐림 + 얇은 테두리). 시간 초과(연두 바탕)와 다른 화면(surface)은 예전 카드 그대로. */
const GLASS_BOX={borderRadius:18,borderWidth:StyleSheet.hairlineWidth*2,borderColor:'rgba(255,255,255,0.14)',shadowColor:'#000',shadowOpacity:.5,shadowRadius:20,shadowOffset:{width:0,height:10}};
/** The card shared by the ⋯ menu and the rest list. Taps go through while the keyboard is up.
 *  surface: a screen outside the timer (commute radio settings, #DZRN6) passes its own card colour instead of the focus colours. */
export function FocusMenuCard({open,close,colors:p,inverted,landscape,testID,children,surface}:{open:boolean;close:()=>void;colors:FocusMenuColors;inverted:boolean;landscape:boolean;testID:string;children:React.ReactNode;surface?:string}){
 const insets=useSafeAreaInsets(),{width,height}=useWindowDimensions(),glass=!surface&&!inverted;
 return <Modal supportedOrientations={['portrait','landscape']} visible={open} transparent animationType="fade" onRequestClose={close}>
  <View style={{flex:1,backgroundColor:inverted?'rgba(40,60,20,0.25)':glass?'rgba(0,0,0,0.35)':'rgba(0,0,0,0.45)'}}>
   <Pressable accessibilityRole="button" accessibilityLabel="메뉴 닫기" onPress={close} style={{position:'absolute',top:0,left:0,right:0,bottom:0}}/>
   <View testID={testID} style={{position:'absolute',top:insets.top+(landscape?space.xs:space.xxs)+control.touch+space.xs,right:insets.right+space.md,width:focusCardWidth(width),maxHeight:height-insets.top-insets.bottom-control.touch-space.xl,...(glass?GLASS_BOX:{borderRadius:radii.card,backgroundColor:surface??(inverted?overtimeTheme.colors.card:focusTheme.colors.card),borderWidth:1,borderColor:p.line})}}>
    {glass?<GlassFill/>:null}
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:space.xs}}>{children}</ScrollView>
   </View>
  </View>
 </Modal>;
}

const WRITE_HINT=['타이머는 멈추지 않아요.','쉬는 시간에 다시 볼 수 있어요.'];
/** Replaces the menu rows. Saving keeps the menu open and empties the field so a second thought can follow. */
export function ParkingWrite({colors:p,inverted,onBack}:{colors:FocusMenuColors;inverted:boolean;onBack:()=>void}){
 const [text,setText]=useState(''),[note,setNote]=useState(''),busy=useRef(false);
 const empty=!text.trim(),fill=inverted?p.text:p.accent,onFill=inverted?p.panel:p.onAccent;
 const save=async()=>{
  if(busy.current||empty)return;
  busy.current=true;
  try{
   let count=0;
   await updateParking(list=>{const next=addParking(startFreshParking(list),text,Crypto.randomUUID(),Date.now());count=openParking(next).length;return next;});
   tapLight();setText('');setNote(`적어 뒀어요. 지금까지 ${count}개예요.`);
  }catch{setNote('저장하지 못했어요. 다시 눌러 주세요.');}
  finally{busy.current=false;}
 };
 return <View testID="focus-parking-write" style={{gap:space.xs,padding:space.xxs}}>
  <View style={{flexDirection:'row',alignItems:'center',gap:space.xxs}}>
   <Pressable accessibilityRole="button" accessibilityLabel="메뉴로 돌아가기" onPress={onBack} style={{width:control.touch,height:control.touch,alignItems:'center',justifyContent:'center'}}><Ionicons name="chevron-back" size={20} color={p.text}/></Pressable>
   <View style={{flex:1}}><InfoTip inline label="적어 두기 도움말" text={WRITE_HINT} color={p.muted}><Text style={{...type.label,color:p.text}}>떠오른 것 적어 두기</Text></InfoTip></View>
  </View>
  <TextInput autoFocus value={text} onChangeText={setText} maxLength={PARKING_TEXT_MAX} placeholder="지금 안 할 일을 한 줄로" placeholderTextColor={p.muted} accessibilityLabel="떠오른 것 한 줄" returnKeyType="done" blurOnSubmit={false} onSubmitEditing={()=>void save()} style={{...type.body,color:p.text,minHeight:control.compact,paddingHorizontal:space.sm,paddingVertical:space.xs,borderRadius:radii.control,borderWidth:1,borderColor:empty?p.line:fill,backgroundColor:p.cell}}/>
  <Pressable accessibilityRole="button" accessibilityState={{disabled:empty}} disabled={empty} onPress={()=>void save()} style={({pressed})=>({minHeight:control.compact,alignItems:'center',justifyContent:'center',borderRadius:radii.control,backgroundColor:fill,opacity:empty?.5:pressed?.8:1})}><Text style={{...type.label,color:onFill}}>적어 두기</Text></Pressable>
  {note?<Text accessibilityLiveRegion="polite" style={{...type.caption,color:p.muted,paddingHorizontal:space.xxs}}>{note}</Text>:null}
 </View>;
}

type LineColors={text:string;muted:string;check:string};
const tick=(id:string)=>{tapLight();void updateParking(list=>toggleParking(list,id)).catch(()=>{});};
const remove=(id:string)=>{tapLight();void updateParking(list=>removeParking(list,id)).catch(()=>{});};
/** A ticked line gets a filled mark and a strike-through, so it does not depend on colour alone. */
function ParkingLine({note,colors:c,removable}:{note:ParkingNote;colors:LineColors;removable?:boolean}){
 return <View style={{flexDirection:'row',alignItems:'center'}}>
  <Pressable accessibilityRole="checkbox" accessibilityState={{checked:!!note.done}} accessibilityLabel={note.text} onPress={()=>tick(note.id)} style={{flex:1,minHeight:control.touch,flexDirection:'row',alignItems:'center',gap:space.xs}}>
   <Ionicons name={note.done?'checkmark-circle':'ellipse-outline'} size={22} color={note.done?c.check:c.muted}/>
   <Text style={{...type.body,flex:1,color:note.done?c.muted:c.text,textDecorationLine:note.done?'line-through':'none'}}>{note.text}</Text>
  </Pressable>
  {removable?<Pressable accessibilityRole="button" accessibilityLabel={`${note.text} 지우기`} onPress={()=>remove(note.id)} style={{width:control.touch,height:control.touch,alignItems:'center',justifyContent:'center'}}><Ionicons name="close" size={18} color={c.muted}/></Pressable>:null}
 </View>;
}

/** Opened only by the rest screen's button. Stays open when the last line is ticked; closes when no line is left. */
export function ParkingRestSheet({open,close,colors:p,inverted,landscape}:{open:boolean;close:()=>void;colors:FocusMenuColors;inverted:boolean;landscape:boolean}){
 const list=useParkingNotes();
 useEffect(()=>{if(open&&!list.length)close();},[open,list.length,close]);
 const colors={text:p.text,muted:p.muted,check:inverted?p.text:p.accent};
 return <FocusMenuCard open={open} close={close} colors={p} inverted={inverted} landscape={landscape} testID="focus-parking-rest">
  <View style={{padding:space.xxs}}>
   <View style={{minHeight:control.touch,flexDirection:'row',alignItems:'center',gap:space.xs}}><Text style={{...type.label,color:p.text,flex:1}}>공부 중 적어 둔 것</Text><Text style={{...type.caption,color:p.muted}}>{`${openParking(list).length}개 남음`}</Text></View>
   {list.map(n=><ParkingLine key={n.id} note={n} colors={colors} removable/>)}
  </View>
 </FocusMenuCard>;
}

/** Study tab, under the focus card. No card on a first day, once every line is ticked, or in sample mode (these are real notes, BL-39). */
export function ParkingStudyCard(){
 const list=useParkingNotes(),{colors:c}=useTheme(),[all,setAll]=useState(false),showcase=useShowcase(),lines=parkingCardLines(list);
 if(showcase||!lines.length)return null;
 const colors={text:c.text,muted:c.textMuted,check:c.primary};
 return <CardView>
  <Copy variant="label">공부 중 적어 둔 것</Copy>
  <View>{(all?list:lines).map(n=><ParkingLine key={n.id} note={n} colors={colors}/>)}</View>
  {!all&&list.length>PARKING_CARD_LINES?<Link label={`모두 보기 (${list.length})`} onPress={()=>setAll(true)}/>:null}
 </CardView>;
}
