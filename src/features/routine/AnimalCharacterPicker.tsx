import {displayAnimalCharacters} from './animalPresentation';
import {AUTO_SCENE_FRIENDS,animalRoles,resolveSceneFriend} from './animalCast';
import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {BoriMascot} from './AnimalMascot';
import {FRIEND_SCENES,setSceneFriend,useFriendCast,type FriendScene} from '../../lib/animalPreference';
import {animalCharacters,type AnimalCharacterId} from './animalAssets';
import {InfoTip} from './InfoTip';
import {useTheme} from '../../theme/ThemeContext';
import {koreanTitle} from '../../theme/tokens';

const nameOf=(id:AnimalCharacterId)=>animalCharacters.find(c=>c.id===id)!.name;
const AUTO='auto';

/** 장면별 친구: 홈 친구를 바꿔도 다른 장면은 각자 친구를 지킨다. 장면마다 직접 고르거나 자동(골고루)으로 둔다. */
export function AnimalCharacterPicker({initialOpen=null}:{initialOpen?:FriendScene|null}={}){
 const cast=useFriendCast(),{colors:c}=useTheme(),[open,setOpen]=useState<FriendScene|null>(initialOpen),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const choose=(scene:FriendScene,id:AnimalCharacterId|null)=>{setBusy(true);setError('');void setSceneFriend(scene,id).then(()=>setOpen(null)).catch(()=>setError('선택을 저장하지 못했어요. 다시 눌러 주세요.')).finally(()=>setBusy(false))};
 return <View style={{gap:10}} testID="scene-friend-picker">
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <Text {...koreanTitle.props} style={{...koreanTitle.style,fontSize:19,fontWeight:'800',color:c.text}}>장면별 친구</Text>
   <InfoTip label="장면별 친구 도움말" text={['홈 친구를 바꿔도 다른 장면의 친구는 그대로예요.','자동은 장면마다 어울리는 친구가 나와요. 동작이 필요한 순간에는 검은 고양이가 이어서 해요.','직접 고른 친구에게 없는 동작은 그 친구가 가만히 숨 쉬는 모습으로 보여요.']}/>
  </View>
  <View style={{borderRadius:18,borderWidth:1,borderColor:c.border,backgroundColor:c.card,overflow:'hidden'}}>
   {FRIEND_SCENES.map(({id:scene,label},index)=>{
    const assigned=scene==='home'?cast.main:cast.scenes[scene],auto=scene!=='home'&&!assigned,shown=auto?AUTO_SCENE_FRIENDS[scene as Exclude<FriendScene,'home'>]:resolveSceneFriend(scene,'A01',cast),expanded=open===scene;
    return <View key={scene} style={{borderTopWidth:index?1:0,borderTopColor:c.border}}>
     <Pressable testID={'scene-friend-row-'+scene} accessibilityRole="button" accessibilityLabel={`${label} 친구 ${auto?'자동':nameOf(shown)}`} accessibilityState={{expanded}} onPress={()=>setOpen(expanded?null:scene)} style={{flexDirection:'row',alignItems:'center',gap:10,paddingVertical:6,paddingHorizontal:12,minHeight:56}}>
      <View pointerEvents="none" style={{width:44,height:44}}><BoriMascot autoMove={false} interactive={false} staticPose size={44} character={shown} action="A01"/></View>
      <Text {...koreanTitle.props} style={{...koreanTitle.style,flex:1,fontSize:16,fontWeight:'700',color:c.text}}>{label}</Text>
      <Text style={{fontSize:14,fontWeight:'700',color:auto?c.textMuted:c.primary}}>{auto?'자동':nameOf(shown)}</Text>
      <Text importantForAccessibility="no" accessibilityElementsHidden style={{fontSize:14,color:c.textMuted,width:14,textAlign:'center'}}>{expanded?'▴':'▾'}</Text>
     </Pressable>
     {expanded?<View testID={'scene-friend-options-'+scene} style={{flexDirection:'row',flexWrap:'wrap',gap:8,paddingHorizontal:12,paddingBottom:12}}>
      {scene==='home'?null:<Option label="자동" sub="골고루" selected={auto} busy={busy} onPress={()=>choose(scene,null)} testID={'scene-friend-'+scene+'-'+AUTO}/>}
      {displayAnimalCharacters.map(character=><Option key={character.id} testID={'scene-friend-'+scene+'-'+character.id} label={character.name} selected={assigned===character.id} busy={busy} onPress={()=>choose(scene,character.id)} friend={character.id}/>)}
     </View>:null}
    </View>;
   })}
  </View>
  {error?<Text style={{color:c.text}}>{error}</Text>:null}
 </View>;
}
function Option({label,sub,selected,busy,onPress,friend,testID}:{label:string;sub?:string;selected:boolean;busy:boolean;onPress:()=>void;friend?:AnimalCharacterId;testID:string}){
 const {colors:c}=useTheme();
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label+' 선택'} accessibilityState={{selected,disabled:busy}} disabled={busy} onPress={onPress} style={{width:'23%',alignItems:'center',paddingVertical:6,paddingHorizontal:2,borderRadius:14,borderWidth:selected?2:1,borderColor:selected?c.primary:c.border,backgroundColor:c.card}}>
  <View pointerEvents="none" style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}>{friend?<BoriMascot autoMove={false} interactive={false} staticPose size={44} character={friend} action={animalRoles[friend].pose}/>:<Text style={{fontSize:20,color:c.textMuted}}>✦</Text>}</View>
  <Text {...koreanTitle.props} numberOfLines={1} style={{...koreanTitle.style,fontSize:12,color:c.text,fontWeight:'700',textAlign:'center'}}>{label}</Text>
  {sub?<Text style={{fontSize:11,color:c.textMuted}}>{sub}</Text>:null}
  {selected?<Text importantForAccessibility="no" accessibilityElementsHidden style={{position:'absolute',top:2,right:5,fontSize:12,fontWeight:'800',color:c.primary}}>✓</Text>:null}
 </Pressable>;
}
