import React,{useMemo} from 'react';
import {Pressable,Text,View} from 'react-native';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {n3Deck} from '../../lib/n3Deck';
import type {Word} from '../../lib/routineModel';
import {pairLabel,phraseParts,verbPairOf} from '../../lib/verbPairs';
import {useTheme} from '../../theme/ThemeContext';
import {FeatureBoundary} from './FeatureBoundary';
import {useRoutine} from './RoutineProvider';
import {useStudyAudio} from './StudyAudio';

/**
 * 짝 한 줄 (BL-37): "짝: 割れる（われる）· 皿を割る ↔ 皿が割れる". を·が만 색을 바꾼다.
 * 짝 단어를 누르면 그 카드에 있는 Word_Audio를 튼다(내 덱의 음성 경로를 먼저 쓰고, 없으면 기본 덱). 저절로는 틀지 않는다.
 * 스위치(새 기능 > 자동사·타동사 짝)가 꺼져 있거나 그리다 실패하면 아무것도 그리지 않는다.
 */
export function VerbPairLine({word,paused=false}:{word:Word;paused?:boolean}){
 const switches=useFeatureSwitches();
 if(!switches.verbPairs||word.kind==='sentence'||!verbPairOf(word.fields?.ID))return null;
 return <FeatureBoundary name="verb-pair" fallback={null}><VerbPairBody word={word} paused={paused}/></FeatureBoundary>;
}
function VerbPairBody({word,paused}:{word:Word;paused:boolean}){
 const {colors:c}=useTheme(),{data}=useRoutine(),found=verbPairOf(word.fields?.ID)!;
 const note=useMemo(()=>data.words.find(w=>w.fields?.ID===found.pair.id&&w.kind!=='sentence')?.fields??n3Deck.notes.find(n=>n.ID===found.pair.id),[data.words,found.pair.id]);
 const audio=useStudyAudio(note,'word',!paused,false); // paused: no pair sound, and a playing one stops (Theo)
 const phrase=(text:string,verb:string)=>phraseParts(text,verb).map((p,i)=><Text key={i} style={p.particle?{color:c.primary,fontWeight:'800'}:undefined}>{p.text}</Text>);
 return <View testID="study-verb-pair" style={{flexDirection:'row',flexWrap:'wrap',alignItems:'center',gap:6}}>
  <Text style={{color:c.textMuted,fontSize:13}}>짝:</Text>
  <Pressable accessibilityRole="button" accessibilityLabel={`짝 단어 ${found.pair.word} 듣기`} disabled={paused||audio.wordSource===null} onPress={e=>{e.stopPropagation();void audio.play('word');}} style={{minHeight:44,justifyContent:'center'}}>
   <Text style={{color:c.text,fontSize:15,fontWeight:'700'}}>{pairLabel(found.pair)}</Text>
  </Pressable>
  <Text style={{color:c.textMuted,fontSize:13}}>·</Text>
  <Text style={{color:c.text,fontSize:14}}>{phrase(found.mine,found.mineVerb)}<Text style={{color:c.textMuted}}>{' ↔ '}</Text>{phrase(found.theirs,found.pair.word)}</Text>
 </View>;
}
