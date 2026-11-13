import React,{useRef,useState} from 'react';
import {Pressable,ScrollView,Text,View} from 'react-native';
import {ExperienceModal as Modal} from './ExperienceModal';
import {HOME_BOOKMARK_LIMIT,HOME_BOOKMARK_OPTIONS,HomeBookmarkId} from '../../lib/homeBookmarks';
import {control,radii,space,type} from '../../theme/tokens';
import {Action,Icon,Notice} from './ui';
import {InfoTip} from './InfoTip';
import {usePriorityVisuals} from './PriorityUI';

export function HomeBookmarkPicker({initial,onCancel,onSave}:{initial:readonly HomeBookmarkId[];onCancel:()=>void;onSave:(ids:HomeBookmarkId[])=>Promise<void>}){
 const p=usePriorityVisuals(),[draft,setDraft]=useState([...initial]),[busy,setBusy]=useState(false),[error,setError]=useState(''),saving=useRef(false);
 const toggle=(id:HomeBookmarkId)=>{setError('');setDraft(previous=>previous.includes(id)?previous.filter(item=>item!==id):previous.length<HOME_BOOKMARK_LIMIT?[...previous,id]:previous)};
 const save=()=>{if(saving.current)return;saving.current=true;setBusy(true);void onSave(draft).catch(()=>{saving.current=false;setError('책갈피를 저장하지 못했어요. 다시 시도해 주세요.');setBusy(false)})};
 return <Modal supportedOrientations={['portrait','landscape']} visible transparent animationType="none" onRequestClose={()=>{if(!saving.current)onCancel()}}>
  <View style={{flex:1,backgroundColor:'#0009',justifyContent:'center',padding:space.md}}>
   <View accessibilityViewIsModal style={{maxHeight:'90%',borderRadius:radii.card,backgroundColor:p.paper,padding:space.md,gap:space.md}}>
    <InfoTip inline label="책갈피 도움말" color={p.muted} text={['추천은 항상 맨 위에 있어요.',`자주 쓰는 기능을 최대 ${HOME_BOOKMARK_LIMIT}개 골라요.`,'비워 두면 추천만 보여요.']}><Text accessibilityRole="header" style={[type.section,{color:p.ink}]}>홈 책갈피 고르기</Text></InfoTip>
    <ScrollView style={{flexShrink:1}} contentContainerStyle={{gap:space.xs}}>
     {HOME_BOOKMARK_OPTIONS.map(option=>{const checked=draft.includes(option.id),full=draft.length>=HOME_BOOKMARK_LIMIT&&!checked;return <Pressable key={option.id} accessibilityRole="checkbox" accessibilityLabel={option.label} accessibilityState={{checked,disabled:busy||full}} disabled={busy||full} onPress={()=>toggle(option.id)} style={{flexDirection:'row',alignItems:'center',minHeight:control.large,padding:space.sm,gap:space.sm,borderRadius:radii.chip,backgroundColor:checked?p.brandSoft:p.mutedSurface,opacity:full?.55:1}}><Icon name={option.icon} color={checked?p.brandInk:p.muted} size={22}/><Text style={[type.label,{flex:1,color:p.ink}]}>{option.label}</Text><Icon name={checked?'checkmark-circle':'ellipse-outline'} color={checked?p.brandInk:p.muted} size={24}/></Pressable>})}
    </ScrollView>
    <Text style={[type.caption,{color:p.muted}]}>{draft.length}/{HOME_BOOKMARK_LIMIT}개 선택</Text>
    {error?<Notice tone="error">{error}</Notice>:null}
    <View style={{flexDirection:'row',gap:space.sm}}><View style={{flex:1}}><Action secondary disabled={busy} label="취소" onPress={()=>{if(!saving.current)onCancel()}}/></View><View style={{flex:1}}><Action disabled={busy} label={busy?'저장 중…':'저장'} onPress={save}/></View></View>
   </View>
  </View>
 </Modal>;
}
