import React,{useRef,useState,useSyncExternalStore} from 'react';
import {Pressable,StyleSheet,Text,View} from 'react-native';
import {n2SentenceById,prepWordsFor,previewWords,type LongProgram,type PrepWord} from '../../lib/longRadio';
import {longRadioState,playWordSound,subscribeLongRadio} from '../../lib/longRadioPlayer';
import {addMyWord} from '../../lib/myWords';
import type {RoutineData} from '../../lib/routineModel';
import {radioPrepAudio} from '../../../assets/radio/n2SentenceAudio';
import {longRadioAudio} from '../../../assets/radio/longRadioAudio';
// 영어 라디오의 단어·예문 음성(en-prep/...)과 문장 음성은 longRadioAudio에 함께 들어 있다.
const prepClip=(key:string)=>radioPrepAudio[key]??longRadioAudio[key];
import {useTheme} from '../../theme/ThemeContext';
import {InfoTip} from './InfoTip';
import {useRoutine} from './RoutineProvider';
import {GlassButton} from './radio/GlassButton';
import {Copy,Icon} from './ui';
import {PillButton} from './radio/PillButton';

const clean=(s:string)=>s.trim().normalize('NFC');
/** Same duplicate rule as the radio word sheet: any active card whose front or deck word is this word. */
export const wordInDeck=(data:RoutineData,word:string)=>data.words.some(w=>w.active!==false&&[w.front,w.fields?.Word].some(v=>typeof v==='string'&&clean(v)===clean(word)));
/** The card back saved to my words: reading first, then the meaning (front is the word itself). */
export const prepCardBack=(w:PrepWord)=>!w.reading||w.reading===w.word?w.meaning:`${w.reading} · ${w.meaning}`;

/**
 * Episode detail, "듣기 전 단어": curated hard words for an N2 episode (n2-prep-words.json).
 * Tap a card to see the episode sentence and one extra example; play buttons appear only for clips that exist
 * and only while the radio is idle (word sounds never mix into the radio). "단어장에 넣기" uses the existing my-words deck.
 * Episodes without a curated list (N3 ep01) keep the deck-based preview.
 */
export function LongRadioWordPrep({program}:{program:LongProgram}){
 const {colors:c}=useTheme(),group={backgroundColor:c.card,borderColor:c.border,borderWidth:StyleSheet.hairlineWidth*2,borderRadius:16,overflow:'hidden' as const},{data,update,ready}=useRoutine(),radio=useSyncExternalStore(subscribeLongRadio,longRadioState,longRadioState);
 const [open,setOpen]=useState<string|null>(null),[saving,setSaving]=useState<string|null>(null),[error,setError]=useState<{id:string;text:string}|null>(null);
 const writing=useRef(false);
 const words=prepWordsFor(program.id),idle=radio.status==='idle';
 if(!words.length){
  const preview=previewWords(data,program);
  return preview.length?<View style={group}>{preview.map((word,i)=><View key={word.word} style={[s.word,{borderColor:c.border},i===preview.length-1&&s.last]}><Text style={[s.title,{color:c.text}]}>{word.word} <Text style={{fontSize:14,color:c.textMuted}}>{word.reading}</Text></Text><Copy muted>{word.meaning}</Copy></View>)}</View>:<Copy muted>오늘은 따로 익힐 단어가 없어요. 바로 들어도 돼요.</Copy>;
 }
 const play=(source:number|undefined)=>{if(source!==undefined&&idle)void playWordSound(source)};
 const save=async(w:PrepWord)=>{
  if(writing.current||!ready||!update)return;
  writing.current=true;setSaving(w.id);setError(null);
  try{await update(current=>{if(wordInDeck(current,w.word))throw new Error('이미 단어장에 있어요.');return addMyWord(current,w.word,prepCardBack(w))})}
  catch(e){setError({id:w.id,text:e instanceof Error?e.message:'저장하지 못했어요. 다시 눌러 주세요.'})}
  finally{writing.current=false;setSaving(null)}
 };
 const sound=(label:string,source:number|undefined)=>source===undefined?null:<GlassButton size={44} label={label} icon="volume-high-outline" disabled={!idle} onPress={()=>play(source)}/>;
 return <View style={{gap:8}}>
  <View style={s.row}><Copy muted size={13}>{words.length}개 · 눌러서 예문 보기</Copy><InfoTip label="듣기 전 단어 도움말" text={['이 이야기에서 N2 학습자에게 어려운 단어를 골랐어요.','눌러서 펼치면 이야기 속 문장과 예문을 볼 수 있어요.','소리는 녹음이 준비된 것만 나와요. 라디오가 재생 중일 때는 단어 소리를 틀지 않아요.','단어장에 넣으면 내 단어에 단어와 읽기·뜻이 저장돼요.']}/></View>
  <View style={group}>{words.map((w,i)=>{
   const expanded=open===w.id,line=n2SentenceById(program.id,w.sentenceId),have=wordInDeck(data,w.word);
   const cut=line?line.ja.indexOf(w.surface):-1;
   return <View key={w.id} style={[s.word,{borderColor:c.border},i===words.length-1&&s.last]}>
    <View style={s.row}>
     <Pressable accessibilityRole="button" accessibilityLabel={`${w.word} ${w.reading} ${w.meaning}`} accessibilityHint={expanded?'예문을 접어요':'예문을 펼쳐요'} accessibilityState={{expanded}} onPress={()=>setOpen(expanded?null:w.id)} style={s.head}>
      <Text style={[s.title,{color:c.text}]}>{w.word} <Text style={{fontSize:14,fontWeight:'400',color:c.textMuted}}>{w.reading}</Text></Text>
      <Copy muted>{w.meaning}{w.pos?` · ${w.pos}`:''}</Copy>
     </Pressable>
     {sound(`${w.word} 발음 듣기`,prepClip(w.audio.word))}
     <Icon name={expanded?'chevron-up':'chevron-down'} size={20} color={c.textMuted}/>
    </View>
    {expanded?<View style={s.body}>
     {line?<View style={s.block}>
      <View style={s.row}><Copy muted size={12}>이 이야기에서 · {line.n}번째 문장</Copy>{sound(`${w.word}가 나오는 문장 듣기`,longRadioAudio[w.audio.sentence])}</View>
      <Text style={[s.ja,{color:c.text}]}>{cut<0?line.ja:<>{line.ja.slice(0,cut)}<Text style={{fontWeight:'800',color:c.primary}}>{w.surface}</Text>{line.ja.slice(cut+w.surface.length)}</>}</Text>
      <Copy muted>{line.ko}</Copy>
     </View>:null}
     <View style={s.block}>
      <View style={s.row}><Copy muted size={12}>예문</Copy>{sound(`${w.word} 예문 듣기`,prepClip(w.audio.example))}</View>
      <Text style={[s.ja,{color:c.text}]}>{w.example.ja}</Text>
      <Copy muted>{w.example.ko}</Copy>
     </View>
     <PillButton secondary label={have?'단어장에 있어요':saving===w.id?'넣는 중…':'단어장에 넣기'} accessibilityLabel={have?`${w.word} 단어장에 있어요`:`${w.word} 단어장에 넣기`} disabled={have||!ready||saving!==null} onPress={()=>void save(w)}/>
     {error?.id===w.id?<Copy muted size={12}>{error.text}</Copy>:null}
    </View>:null}
   </View>;
  })}</View>
 </View>;
}

const s=StyleSheet.create({
 word:{paddingVertical:12,paddingHorizontal:14,borderBottomWidth:StyleSheet.hairlineWidth,gap:5},last:{borderBottomWidth:0},
 title:{fontSize:19,lineHeight:27,fontWeight:'700'},
 row:{flexDirection:'row',alignItems:'center',gap:8,justifyContent:'space-between'},
 head:{flex:1,minHeight:44,justifyContent:'center',gap:2},
 body:{gap:12,paddingTop:6},
 block:{gap:4},
 ja:{fontSize:17,lineHeight:26},
});
