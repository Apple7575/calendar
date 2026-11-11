import {displayAnimalCharacters} from './animalPresentation';
import {animalRoles} from './animalCast';
import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {BoriMascot} from './AnimalMascot';
import {useAnimalCharacter,setAnimalCharacter} from '../../lib/animalPreference';
import {useTheme} from '../../theme/ThemeContext';
import {koreanTitle} from '../../theme/tokens';
export function AnimalCharacterPicker(){
 const selected=useAnimalCharacter(),{colors:c}=useTheme(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 return <View style={{gap:10}}><Text style={{fontSize:19,fontWeight:'800',color:c.text}}>홈에서 함께할 친구</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{displayAnimalCharacters.map(character=><Pressable key={character.id} accessibilityRole="button" accessibilityLabel={character.name+' 선택'} accessibilityState={{selected:selected===character.id,disabled:busy}} disabled={busy} onPress={()=>{setBusy(true);setError('');void setAnimalCharacter(character.id).catch(()=>setError('선택을 저장하지 못했어요. 다시 눌러 주세요.')).finally(()=>setBusy(false))}} style={{minWidth:60,flex:1,alignItems:'center',paddingVertical:8,paddingHorizontal:2,borderRadius:16,borderWidth:selected===character.id?2:1,borderColor:selected===character.id?c.primary:c.border,backgroundColor:c.card}}><View pointerEvents="none"><BoriMascot autoMove={false} interactive={false} size={56} character={character.id} action={animalRoles[character.id].pose}/></View><Text {...koreanTitle.props} style={{...koreanTitle.style,fontSize:13,color:c.text,fontWeight:'700',textAlign:'center'}}>{character.name}</Text><Text {...koreanTitle.props} style={{...koreanTitle.style,fontSize:13,lineHeight:20,color:c.textMuted,marginTop:3,textAlign:'center'}}>{animalRoles[character.id].label}</Text>{selected===character.id?<Text importantForAccessibility="no" accessibilityElementsHidden style={{position:'absolute',top:4,right:6,fontSize:13,fontWeight:'800',color:c.primary}}>✓</Text>:null}</Pressable>)}</View>{error?<Text style={{color:c.text}}>{error}</Text>:null}</View>;
}
