import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,Pressable,StyleSheet,Text,View} from 'react-native';
import {useFocusEffect} from '@react-navigation/native';
import {createQuestionVoice,radioPlayingNow,type QuestionVoiceState} from '../../../lib/questionVoice';
import type {SpeakingLanguage} from '../../../lib/speakingTopics';
import {Icon} from '../ui';
import {SPEAKING_ACCENT,SPEAKING_ACCENT_SOFT} from './speakingTheme';
import {MUTED} from './SpeakingShell';

/**
 * 11/16 질문 읽어 주기: 서버 목소리로 질문을 읽는 작은 스피커 버튼. auto면 새 질문마다 한 번 저절로 읽는다(라디오 재생 중이면 건너뜀).
 * 다시 누르면 멈춘다. 화면을 떠나거나 앱을 내리거나 마이크를 열면(학습 소리 한 줄) 멈춘다.
 * 못 받으면 소리만 없다: 저절로 읽다 실패하면 아무것도 안 띄우고, 버튼을 눌러 실패했을 때만 작은 글 한 줄.
 */
export function QuestionVoiceButton({text,language='ko-KR',auto=false,radioBusy=radioPlayingNow}:{text:string;language?:SpeakingLanguage;auto?:boolean;radioBusy?:()=>boolean}){
 const [state,setState]=useState<QuestionVoiceState>('idle'),[tapped,setTapped]=useState(false);
 const owner=useRef(Symbol('question-voice')).current;
 const ctl=useRef<ReturnType<typeof createQuestionVoice>|null>(null),played=useRef('');
 useEffect(()=>{const c=createQuestionVoice(owner,setState);ctl.current=c;return()=>{if(ctl.current===c)ctl.current=null;c.dispose()}},[owner]);
 // 다른 질문이 오면 읽던 것을 멈춘다.
 useEffect(()=>{setTapped(false);return()=>{void ctl.current?.stop()}},[text,language]);
 useEffect(()=>{
  const key=language+'\u001f'+text;
  if(!auto||!text.trim()||played.current===key)return;
  played.current=key;
  if(!radioBusy())void ctl.current?.play(text,language);
 // eslint-disable-next-line react-hooks/exhaustive-deps
 },[text,language,auto]);
 useFocusEffect(React.useCallback(()=>()=>{void ctl.current?.stop()},[]));
 useEffect(()=>{const sub=AppState.addEventListener('change',st=>{if(st!=='active')void ctl.current?.stop()});return()=>sub.remove()},[]);
 const loading=state==='loading',playing=state==='playing';
 const press=()=>{if(loading||playing){void ctl.current?.stop();return}setTapped(true);void ctl.current?.play(text,language)};
 return <View style={st.row}>
  <Pressable testID="question-voice" accessibilityRole="button" accessibilityLabel={loading||playing?'질문 읽기 멈추기':'질문 듣기'} accessibilityState={{busy:loading}} onPress={press} hitSlop={8}
   style={({pressed})=>[st.button,playing?st.on:null,{opacity:pressed?.7:1}]}>
   {loading?<ActivityIndicator testID="질문 음성 받는 중" size="small" color={SPEAKING_ACCENT}/>:<Icon name={playing?'volume-high':'volume-medium'} size={18} color={SPEAKING_ACCENT}/>}
  </Pressable>
  {playing?<Text style={st.hint}>읽는 중</Text>:state==='failed'&&tapped?<Text style={st.hint}>지금은 질문을 읽어 줄 수 없어요</Text>:null}
 </View>;
}
const st=StyleSheet.create({
 row:{flexDirection:'row',alignItems:'center',gap:8},
 button:{width:32,height:32,borderRadius:16,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(255,255,255,0.10)'},
 on:{backgroundColor:SPEAKING_ACCENT_SOFT},
 hint:{color:MUTED,fontSize:12,fontWeight:'600'},
});
