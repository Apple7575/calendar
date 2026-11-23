import React,{useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import {extraJapaneseExamples,type JapaneseExample} from '../../lib/japaneseExamples';
import type {Word} from '../../lib/routineModel';
import {studyExampleMatch} from '../../lib/studyExampleHighlight';
import {useTheme} from '../../theme/ThemeContext';
import {Copy} from './ui';

export function MoreJapaneseExamples({word,deckWords}:{word:Word;deckWords:readonly Word[]}){
 const [open,setOpen]=useState(false),[examples,setExamples]=useState<JapaneseExample[]>([]);
 const {colors:c}=useTheme();
 const headword=word.fields?.Word;
 if(!headword||word.kind==='sentence')return null;
 return <View style={{gap:8}}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:open}} onPress={event=>{
   event.stopPropagation();if(!open)setExamples(extraJapaneseExamples(word,deckWords,studyExampleMatch));setOpen(!open);
  }} style={{minHeight:44,justifyContent:'center'}}><Copy size={13} weight="700" style={{color:c.primary}}>{open?'예문 접기':'예문 더 보기'}</Copy></Pressable>
  {open?(examples.length?examples.map(example=>{
   const match=studyExampleMatch(example.ja,headword),end=match?match.start+match.length:0;
   return <View key={example.ja} style={{backgroundColor:c.inputBg,borderRadius:14,padding:12,gap:4}}>
    <Text style={{color:c.text,fontSize:16,lineHeight:23}}>{match?<>{example.ja.slice(0,match.start)}<Text style={{color:c.success,fontWeight:'800'}}>{example.ja.slice(match.start,end)}</Text>{example.ja.slice(end)}</>:example.ja}</Text>
    <Copy muted size={13}>{example.ko}</Copy>
   </View>;
  }):<Copy muted size={13}>등록된 단어장에서 이 단어가 들어간 다른 예문을 찾지 못했어요.</Copy>):null}
 </View>;
}
