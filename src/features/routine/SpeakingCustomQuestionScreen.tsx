import React,{useState} from 'react';
import {KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {SPEAKING_TOPICS,type SpeakingTopic} from '../../lib/speakingTopics';
import {addQuestionToPack,addSpeakingPack,loadSpeakingPacks,SPEAKING_PACK_LIMITS,speakingPacks,speakingPackTopic,type SpeakingPackLanguage} from '../../lib/speakingPacks';
import {RootScreenProps} from '../../navigation/types';
import {useRoutine} from './RoutineProvider';
import {Notice} from './ui';
import {GlassButton} from './radio/GlassButton';
import {READ_TINT} from './SpeakingReadAloud';
import {SPEAKING_ACCENT,SPEAKING_ON_ACCENT} from './speaking/speakingTheme';
import {FG,MUTED,SpeakingShell} from './speaking/SpeakingShell';
import {SpeakPill} from './speaking/SpeakingRows';

/** 직접 적는 질문 길이. speaking-coach가 받는 질문(300자)보다 짧게 둔다. */
export const CUSTOM_QUESTION_MAX=200;
const NEW='new-pack';

function ChipButton({text,on,onPress,label}:{text:string;on:boolean;onPress:()=>void;label?:string}){
 return <Pressable accessibilityRole="radio" accessibilityLabel={label??text} accessibilityState={{checked:on}} onPress={onPress} style={({pressed})=>[s.chip,on?{backgroundColor:SPEAKING_ACCENT}:null,{opacity:pressed?.75:1}]}>
  <Text style={[s.chipText,on?{color:SPEAKING_ON_ACCENT,fontWeight:'700'}:null]}>{text}</Text>
 </Pressable>;
}

/**
 * 10-②. 질문 직접 입력: 적은 질문 그대로 질문 받기 화면으로 간다(AI 질문 호출 없음). 언어·코치는 고른 주제를 따른다.
 * "+ 새 묶음"이나 내 질문 묶음을 고르면 그 묶음에 질문을 넣고 그 묶음 주제로 시작한다.
 */
export function SpeakingCustomQuestionScreen({navigation}:RootScreenProps<'SpeakingCustomQuestion'>){
 const {ready}=useRoutine();
 const [question,setQuestion]=useState(''),[topicId,setTopicId]=useState<string>(SPEAKING_TOPICS[0].id),[packs,setPacks]=useState<SpeakingTopic[]>([]);
 const [name,setName]=useState(''),[language,setLanguage]=useState<SpeakingPackLanguage>('ko'),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useFocusEffect(React.useCallback(()=>{let on=true;void loadSpeakingPacks().then(()=>{if(on)setPacks(speakingPacks().flatMap(p=>speakingPackTopic(p.id)??[]))});return()=>{on=false}},[]));
 const topics=[...SPEAKING_TOPICS.filter(t=>t.id!=='other'),...packs],isNew=topicId===NEW,isPack=topicId.startsWith('pack-');
 const text=question.replace(/\s+/g,' ').trim(),full=speakingPacks().length>=SPEAKING_PACK_LIMITS.maxPacks;
 const canStart=ready&&!busy&&!!text&&(!isNew||(!!name.trim()&&!full));
 const start=async()=>{
  if(!canStart)return;
  setError('');
  if(!isNew&&!isPack){navigation.replace('SpeakingSession',{topicId,question:text});return}
  setBusy(true);
  try{
   if(isNew){
    const made=await addSpeakingPack({name,language,text});
    if(!made.ok){setError(made.problem==='tooManyPacks'?'내 질문 묶음은 '+SPEAKING_PACK_LIMITS.maxPacks+'개까지예요. 기존 묶음을 골라 주세요.':made.problem==='name'?'묶음 이름은 '+SPEAKING_PACK_LIMITS.nameChars+'자까지 적어 주세요.':'묶음을 저장하지 못했어요. 다시 눌러 주세요.');return}
    navigation.replace('SpeakingSession',{topicId:made.pack.id,question:made.pack.questions[0]});
   }else{
    const added=await addQuestionToPack(topicId,text);
    if(!added.ok){setError(added.problem==='tooMany'?'이 묶음은 질문이 '+SPEAKING_PACK_LIMITS.maxQuestions+'개로 가득 찼어요.':'묶음에 넣지 못했어요. 다시 눌러 주세요.');return}
    navigation.replace('SpeakingSession',{topicId,question:added.question});
   }
  }finally{setBusy(false)}
 };
 return <SpeakingShell cover="speaking:pack" tint={READ_TINT}>
  <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={{flex:1}}>
   <View style={s.head}><Text accessibilityRole="header" style={s.title}>질문 직접 입력</Text><GlassButton dark icon="close" label="닫기" onPress={()=>navigation.goBack()}/></View>
   <ScrollView style={{flex:1}} contentContainerStyle={{gap:10,paddingBottom:16}} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
    <TextInput accessibilityLabel="받고 싶은 질문" value={question} onChangeText={setQuestion} multiline maxLength={CUSTOM_QUESTION_MAX} placeholder="예: 우리 팀에서 가장 어려웠던 갈등을 어떻게 풀었는지 말해 주세요." placeholderTextColor="rgba(235,235,245,0.35)" textAlignVertical="top" style={s.input} selectionColor={SPEAKING_ACCENT} keyboardAppearance="dark"/>
    <Text style={s.count}>{question.length+' / '+CUSTOM_QUESTION_MAX}</Text>
    <Text style={s.meta}>어느 주제에 넣을까요?</Text>
    <View accessibilityRole="radiogroup" style={s.chips}>
     {topics.map(t=><ChipButton key={t.id} text={t.title} on={topicId===t.id} onPress={()=>setTopicId(t.id)}/>)}
     <ChipButton text="+ 새 묶음" label="새 묶음" on={isNew} onPress={()=>setTopicId(NEW)}/>
    </View>
    {isNew?<View style={{gap:8}}>
     {full?<Notice tone="warning">{'내 질문 묶음은 '+SPEAKING_PACK_LIMITS.maxPacks+'개까지예요. 기존 묶음을 골라 주세요.'}</Notice>:null}
     <TextInput accessibilityLabel="새 묶음 이름" value={name} onChangeText={setName} maxLength={SPEAKING_PACK_LIMITS.nameChars} placeholder="묶음 이름 (예: 내 면접 질문)" placeholderTextColor="rgba(235,235,245,0.35)" style={s.name} selectionColor={SPEAKING_ACCENT} keyboardAppearance="dark"/>
     <View accessibilityRole="radiogroup" style={s.chips}><ChipButton text="한국어로 답해요" on={language==='ko'} onPress={()=>setLanguage('ko')}/><ChipButton text="영어로 답해요" on={language==='en'} onPress={()=>setLanguage('en')}/></View>
    </View>:null}
    <Text style={s.meta}>일본어·영어 주제면 그 말로 답하고, 코치도 그 말로 봐요. 기록·다시 연습·모범답안은 다른 질문과 같아요.</Text>
    {error?<Notice tone="error">{error}</Notice>:null}
   </ScrollView>
   <View style={{paddingBottom:8}}><SpeakPill big tone="white" icon="mic" text="이 질문으로 말하기" disabled={!canStart} onPress={()=>void start()}/></View>
  </KeyboardAvoidingView>
 </SpeakingShell>;
}
const s=StyleSheet.create({
 head:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},title:{color:FG,fontSize:20,fontWeight:'800'},
 input:{minHeight:130,marginTop:14,color:FG,fontSize:18,lineHeight:26,fontWeight:'600',borderWidth:1,borderColor:SPEAKING_ACCENT,borderRadius:14,padding:12,backgroundColor:'rgba(255,255,255,0.05)'},
 count:{color:MUTED,fontSize:11,alignSelf:'flex-end'},meta:{color:MUTED,fontSize:13,lineHeight:19},
 chips:{flexDirection:'row',flexWrap:'wrap',gap:8},chip:{minHeight:36,paddingHorizontal:13,borderRadius:999,justifyContent:'center',backgroundColor:'rgba(255,255,255,0.14)'},chipText:{color:FG,fontSize:13,fontWeight:'600'},
 name:{color:FG,fontSize:16,minHeight:46,borderRadius:12,paddingHorizontal:12,backgroundColor:'rgba(255,255,255,0.08)'},
});
