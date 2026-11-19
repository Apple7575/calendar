// 시안 1-2 "내 과목 추가"(대표님: 색 지정 없애 → 이름과 표지만) + 과목 관리(이름 바꾸기·숨기기·순서).
import React,{useEffect,useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import * as Crypto from 'expo-crypto';
import {FOCUS_COVERS,SUBJECT_NAME_MAX,addUserSubject,moveUserSubject,renameUserSubject,setUserSubjectHidden,subjectCover,subjectNameProblem,type FocusCoverId,type UserSubject} from '../../../lib/focusSubjects';
import {updateUserSubjects} from '../../../lib/focusSubjectsStore';
import {RadioCover} from '../RadioCovers';
import {Icon} from '../ui';
import {FG,FOCUS_ACCENT,FOCUS_RED_TEXT,FocusPill,FocusSheet,MUTED,SEP,SheetButtons,SheetCap,sheetInput,sheetInputProps} from './FocusGlass';

/** 과목 추가 시트: 이름(20자까지, 기본·내 과목과 겹치지 않게)과 표지 넷 중 하나. */
export function SubjectAddSheet({open,onClose,list,onAdded}:{open:boolean;onClose:()=>void;list:readonly UserSubject[];onAdded:(name:string)=>void}){
 const [name,setName]=useState(''),[cover,setCover]=useState<FocusCoverId>('default'),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{if(open){setName('');setCover('default');setError('')}},[open]);
 const problem=name.trim()?subjectNameProblem(name,list):null;
 const add=async()=>{
  if(busy)return;const clean=name.trim(),why=subjectNameProblem(clean,list);if(why){setError(why);return;}
  setBusy(true);setError('');
  try{await updateUserSubjects(rows=>addUserSubject(rows,clean,cover,Crypto.randomUUID(),Date.now()));onAdded(clean);}
  catch(e){setError(e instanceof Error?e.message:'과목을 저장하지 못했어요. 다시 눌러 주세요.');}
  finally{setBusy(false)}
 };
 return <FocusSheet open={open} onClose={onClose} label="과목 추가" title="과목 추가" testID="subject-add-sheet">
  <SheetCap>공부할 과목 이름</SheetCap>
  <TextInput testID="subject-name-input" accessibilityLabel="과목 이름" value={name} onChangeText={v=>{setName(v);setError('')}} maxLength={SUBJECT_NAME_MAX} placeholder="예: 정보처리기사 실기" returnKeyType="done" onSubmitEditing={()=>void add()} style={sheetInput} {...sheetInputProps}/>
  <Text style={s.count}>{name.trim().length+' / '+SUBJECT_NAME_MAX}</Text>
  <SheetCap>표지</SheetCap>
  <View accessibilityRole="radiogroup" style={s.covers}>{FOCUS_COVERS.map(c=><Pressable key={c.id} accessibilityRole="radio" accessibilityLabel={c.label+' 표지'} accessibilityState={{checked:cover===c.id}} onPress={()=>setCover(c.id)} style={({pressed})=>[s.cover,{opacity:pressed?.75:1}]}>
   <View style={[s.coverFrame,cover===c.id?{borderColor:FOCUS_ACCENT}:null]}><RadioCover id={c.cover} label={c.label} size="player"/></View>
   <Text style={[s.coverLabel,cover===c.id?{color:FOCUS_ACCENT,fontWeight:'700'}:null]}>{c.label}</Text>
  </Pressable>)}</View>
  {error||problem?<Text accessibilityLiveRegion="polite" style={s.error}>{error||problem}</Text>:null}
  <SheetButtons>
   <View style={{flex:1}}><FocusPill big tone="glass" text="취소" onPress={onClose}/></View>
   <View style={{flex:1}}><FocusPill big tone="accent" text="추가" label="과목 추가하기" loading={busy} disabled={!name.trim()||!!problem} onPress={()=>void add()}/></View>
  </SheetButtons>
 </FocusSheet>;
}

/** 과목 관리: 내 과목만 바꾼다(기본 과목은 그대로). 숨겨도 기록은 남고, 다시 보이게 할 수 있다. */
export function SubjectManageSheet({open,onClose,list,focusName}:{open:boolean;onClose:()=>void;list:readonly UserSubject[];/** 타일을 길게 눌러 열었으면 그 과목 이름 */focusName?:string}){
 const [editing,setEditing]=useState<string|null>(null),[draft,setDraft]=useState(''),[error,setError]=useState('');
 useEffect(()=>{if(!open)return;setError('');const target=list.find(x=>x.name===focusName);setEditing(target?.id??null);setDraft(target?.name??'');},[open]);// eslint-disable-line react-hooks/exhaustive-deps
 const run=(change:(rows:UserSubject[])=>UserSubject[],after?:()=>void)=>{setError('');void updateUserSubjects(change).then(()=>after?.(),e=>setError(e instanceof Error?e.message:'저장하지 못했어요. 다시 눌러 주세요.'));};
 const builtIn=!!focusName&&!list.some(x=>x.name===focusName);
 return <FocusSheet open={open} onClose={onClose} label="과목 관리" title="과목 관리" testID="subject-manage-sheet">
  <Text style={s.note}>{builtIn?`${focusName}은(는) 기본 과목이라 이름을 바꾸거나 숨길 수 없어요.`:'내가 추가한 과목만 바꿀 수 있어요. 숨겨도 공부 기록은 그대로 남아요.'}</Text>
  {list.length?list.map((x,i)=><View key={x.id} testID={'subject-row:'+x.name} style={[s.row,i<list.length-1?{borderBottomWidth:StyleSheet.hairlineWidth,borderColor:SEP}:null]}>
   <RadioCover id={subjectCover(x.name,list)} label={x.name} size="small"/>
   {editing===x.id?<View style={{flex:1,gap:6}}>
    <TextInput testID="subject-rename-input" accessibilityLabel={x.name+' 새 이름'} autoFocus value={draft} onChangeText={v=>{setDraft(v);setError('')}} maxLength={SUBJECT_NAME_MAX} style={[sheetInput,{minHeight:40,paddingVertical:6}]} {...sheetInputProps}/>
    <View style={{flexDirection:'row',gap:8}}><FocusPill tone="glass" text="취소" onPress={()=>setEditing(null)}/><FocusPill tone="accent" text="이름 저장" label={x.name+' 이름 저장'} disabled={!draft.trim()||draft.trim()===x.name} onPress={()=>run(rows=>renameUserSubject(rows,x.id,draft),()=>setEditing(null))}/></View>
   </View>:<>
    <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={[s.name,x.hidden?{color:MUTED}:null]}>{x.name}</Text>{x.hidden?<Text style={s.tag}>숨김 · 기록은 남아 있어요</Text>:null}</View>
    <IconButton icon="create-outline" label={x.name+' 이름 바꾸기'} onPress={()=>{setEditing(x.id);setDraft(x.name);setError('')}}/>
    <IconButton icon={x.hidden?'eye-outline':'eye-off-outline'} label={x.hidden?x.name+' 다시 보이기':x.name+' 숨기기'} onPress={()=>run(rows=>setUserSubjectHidden(rows,x.id,!x.hidden))}/>
    <IconButton icon="chevron-up" label={x.name+' 위로'} disabled={i===0} onPress={()=>run(rows=>moveUserSubject(rows,x.id,-1))}/>
    <IconButton icon="chevron-down" label={x.name+' 아래로'} disabled={i===list.length-1} onPress={()=>run(rows=>moveUserSubject(rows,x.id,1))}/>
   </>}
  </View>):<Text style={s.note}>아직 추가한 과목이 없어요. 오른쪽 위 [+]로 추가해요.</Text>}
  {error?<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>:null}
  <SheetButtons><View style={{flex:1}}><FocusPill big tone="glass" text="닫기" label="과목 관리 닫기" onPress={onClose}/></View></SheetButtons>
 </FocusSheet>;
}
function IconButton({icon,label,onPress,disabled=false}:{icon:React.ComponentProps<typeof Icon>['name'];label:string;onPress:()=>void;disabled?:boolean}){
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={disabled?undefined:onPress} style={({pressed})=>[s.iconBtn,{opacity:disabled?.3:pressed?.6:1}]}><Icon name={icon} size={18} color={FG}/></Pressable>;
}

const s=StyleSheet.create({
 count:{color:MUTED,fontSize:11,alignSelf:'flex-end',marginTop:-4},
 covers:{flexDirection:'row',gap:8},cover:{flex:1,alignItems:'center',gap:4},
 coverFrame:{width:'100%',borderRadius:10,borderWidth:2,borderColor:'transparent',overflow:'hidden'},
 coverLabel:{color:MUTED,fontSize:11},
 error:{color:FOCUS_RED_TEXT,fontSize:12.5},
 note:{color:MUTED,fontSize:12.5,lineHeight:18},
 row:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:8},
 name:{color:FG,fontSize:15,fontWeight:'700'},tag:{color:MUTED,fontSize:11.5,marginTop:2},
 iconBtn:{width:40,height:44,alignItems:'center',justifyContent:'center'},
});
