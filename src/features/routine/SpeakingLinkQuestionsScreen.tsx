import React,{useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {askLinkQuestions} from '../../lib/speakingApi';
import {addSpeakingPack,SPEAKING_PACK_LIMITS,speakingPacks,loadSpeakingPacks,type SpeakingPackLanguage} from '../../lib/speakingPacks';
import {fetchYouTubeTranscript,youtubeVideoId} from '../../lib/youtubeTranscript';
import {QUESTION_COUNTS,type QuestionCount} from '../../../supabase/functions/_shared/speakingQuestions';
import {RootScreenProps} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Copy,Icon,Notice,Page} from './ui';
import {GlassButton} from './radio/GlassButton';
import {SpeakingThemed,SPEAKING_ACCENT,SPEAKING_ON_ACCENT} from './speaking/speakingTheme';
import {SectionHead,SpeakPill} from './speaking/SpeakingRows';

type Busy=''|'fetching'|'asking'|'saving';
const L=SPEAKING_PACK_LIMITS;

/**
 * 10-③. 링크로 질문 만들기: 링크(유튜브는 기기에서 자막을 읽음, 글은 내용을 붙여 넣음) → 서버 AI가 질문 3/5/10개 → 빼기·고치기 → 내 질문 묶음으로 저장하고 시작.
 * 링크 글은 배움 링크 목록에 저장하지 않는다. 서버가 아직 옛 버전이면 "아직 준비 중이에요"만 보여 준다.
 */
export function SpeakingLinkQuestionsScreen({navigation}:RootScreenProps<'SpeakingLinkQuestions'>){
 const {dayKey,ready}=useRoutine(),{colors:c}=useTheme();
 const [url,setUrl]=useState(''),[pasted,setPasted]=useState(''),[needText,setNeedText]=useState(false),[count,setCount]=useState<QuestionCount>(5),[language,setLanguage]=useState<SpeakingPackLanguage>('ko');
 const [busy,setBusy]=useState<Busy>(''),[error,setError]=useState(''),[title,setTitle]=useState(''),[questions,setQuestions]=useState<string[]|null>(null);
 const working=useRef(false);
 const youtube=!!youtubeVideoId(url.trim());
 const canAsk=ready&&!busy&&(pasted.trim().length>=20||(youtube&&!needText));

 /** 원문 확보: 붙여 넣은 글이 있으면 그것, 아니면 유튜브 자막(기기에서). */
 const ask=async()=>{
  if(!canAsk||working.current)return;
  working.current=true;setError('');
  try{
   let source=pasted.trim(),name='';
   if(source.length<20){
    setBusy('fetching');
    const got=await fetchYouTubeTranscript(url.trim());
    if(!got.ok){setNeedText(true);setError(got.reason==='network'?'영상을 불러오지 못했어요. 내용을 붙여 넣어도 돼요.':'자막을 찾지 못했어요. 기억나는 내용을 붙여 넣어 주세요.');return}
    source=got.text;name=got.title;
   }
   setBusy('asking');
   const made=await askLinkQuestions(dayKey,{source,count,language:language==='en'?'en-US':'ko-KR',...(name?{title:name}:{})});
   setTitle(made.title.slice(0,L.nameChars));setQuestions(made.questions);
  }catch(e){setError(e instanceof Error?e.message:'질문을 만들지 못했어요. 잠시 뒤 다시 해 주세요.')}
  finally{setBusy('');working.current=false}
 };
 const save=async()=>{
  const list=(questions??[]).map(q=>q.replace(/\s+/g,' ').trim()).filter(Boolean);
  if(!list.length||!title.trim()||busy||working.current)return;
  working.current=true;setBusy('saving');setError('');
  try{
   await loadSpeakingPacks();
   const made=await addSpeakingPack({name:title,language,text:list.join('\n')});
   if(!made.ok){setError(made.problem==='tooManyPacks'?'내 질문 묶음은 '+L.maxPacks+'개까지예요. 묶음 관리에서 하나를 지운 뒤 저장해 주세요.':made.problem==='name'?'묶음 제목은 '+L.nameChars+'자까지예요.':made.problem==='tooLongLine'?'질문 하나는 '+L.questionChars+'자까지예요.':'묶음을 저장하지 못했어요. 다시 눌러 주세요.');return}
   navigation.replace('SpeakingSession',{topicId:made.pack.id,question:made.pack.questions[0]});
  }finally{setBusy('');working.current=false}
 };
 const back=()=>{if(questions&&!busy){setQuestions(null);return}navigation.goBack()};
 const header=<><View style={s.top}><GlassButton icon="chevron-back" label="뒤로" onPress={back}/></View><Text accessibilityRole="header" style={[s.big,{color:c.text}]}>링크로 질문 만들기</Text></>;
 const chip=(on:boolean)=>[s.seg,on?{backgroundColor:SPEAKING_ACCENT}:null];

 if(questions){
  const full=speakingPacks().length>=L.maxPacks;
  return <SpeakingThemed><Page title="링크로 질문 만들기" showHeader={false} footer={<SpeakPill big tone="white" icon="mic" text={busy==='saving'?'저장하는 중…':'묶음으로 저장하고 시작'} label="묶음으로 저장하고 시작" disabled={!!busy||!title.trim()||!questions.some(q=>q.trim())} onPress={()=>void save()}/>}>
   {header}
   <Text style={[s.label,{color:c.text}]}>묶음 제목</Text>
   <TextInput accessibilityLabel="묶음 제목" value={title} onChangeText={setTitle} maxLength={L.nameChars} style={[s.input,{color:c.text}]} selectionColor={SPEAKING_ACCENT} keyboardAppearance="dark"/>
   {full?<Notice tone="warning">{'내 질문 묶음은 '+L.maxPacks+'개까지예요. 묶음 관리에서 하나를 지운 뒤 저장해 주세요.'}</Notice>:null}
   <SectionHead title="만든 질문" count={String(questions.length)}/>
   {questions.map((q,i)=><View key={i} style={s.qRow}>
    <TextInput accessibilityLabel={(i+1)+'번째 질문'} value={q} onChangeText={v=>setQuestions(list=>list&&list.map((x,j)=>j===i?v:x))} multiline maxLength={L.questionChars} style={[s.qInput,{color:c.text}]} selectionColor={SPEAKING_ACCENT} keyboardAppearance="dark"/>
    <Pressable accessibilityRole="button" accessibilityLabel={(i+1)+'번째 질문 빼기'} disabled={questions.length<=1} onPress={()=>setQuestions(list=>list&&list.filter((_,j)=>j!==i))} hitSlop={6} style={[s.remove,{opacity:questions.length<=1?.35:1}]}><Icon name="remove-circle-outline" size={22} color={c.textMuted}/></Pressable>
   </View>)}
   <Copy variant="caption" muted>질문을 누르면 고칠 수 있어요. 저장하면 말하기 첫 화면 주제에 이 묶음이 생겨요.</Copy>
   {error?<Notice tone="error">{error}</Notice>:null}
   <View style={{height:24}}/>
  </Page></SpeakingThemed>;
 }
 return <SpeakingThemed><Page title="링크로 질문 만들기" showHeader={false} footer={<SpeakPill big tone="white" icon="sparkles" text={busy==='fetching'?'자막 가져오는 중…':busy==='asking'?'AI가 질문 만드는 중…':'질문 만들기'} label="질문 만들기" disabled={!canAsk} onPress={()=>void ask()}/>}>
  {header}
  <Copy muted>글이나 영상을 AI가 읽고, 말로 답할 질문을 만들어요. 만든 질문은 내 질문 묶음으로 저장해요.</Copy>
  <View style={s.card}>
   <Text style={[s.label,{color:c.textMuted,marginTop:0}]}>링크</Text>
   <TextInput accessibilityLabel="링크" value={url} onChangeText={v=>{setUrl(v);setNeedText(false);setError('')}} placeholder="https://youtu.be/... 또는 글 주소" placeholderTextColor={c.textMuted} autoCapitalize="none" autoCorrect={false} keyboardType="url" style={[s.link,{color:SPEAKING_ACCENT}]} selectionColor={SPEAKING_ACCENT} keyboardAppearance="dark"/>
  </View>
  {url.trim()&&!youtube?<Copy variant="caption" muted>유튜브가 아닌 글은 앱이 직접 열지 않아요. 글 내용을 아래에 붙여 넣어 주세요.</Copy>:<Copy variant="caption" muted>유튜브는 자막을 이 폰에서 읽어요. 자막이 없으면 내용을 붙여 넣어도 돼요.</Copy>}
  {needText||(url.trim()&&!youtube)||pasted?<TextInput accessibilityLabel="내용 붙여 넣기" value={pasted} onChangeText={setPasted} multiline placeholder="글·영상 내용을 붙여 넣어 주세요." placeholderTextColor={c.textMuted} textAlignVertical="top" style={[s.input,{minHeight:140,paddingTop:12,color:c.text}]} selectionColor={SPEAKING_ACCENT} keyboardAppearance="dark"/>:null}
  <Text style={[s.label,{color:c.text}]}>질문 개수</Text>
  <View accessibilityRole="radiogroup" style={s.segs}>{QUESTION_COUNTS.map(n=><Pressable key={n} accessibilityRole="radio" accessibilityLabel={n+'개'} accessibilityState={{checked:count===n}} onPress={()=>setCount(n)} style={chip(count===n)}><Text style={[s.segText,count===n?{color:SPEAKING_ON_ACCENT}:null]}>{n}</Text></Pressable>)}</View>
  <Text style={[s.label,{color:c.text}]}>어떤 말로 답할까요?</Text>
  <View accessibilityRole="radiogroup" style={s.segs}>{([['ko','한국어'],['en','영어']] as const).map(([id,name])=><Pressable key={id} accessibilityRole="radio" accessibilityLabel={name+'로 답해요'} accessibilityState={{checked:language===id}} onPress={()=>setLanguage(id)} style={chip(language===id)}><Text style={[s.segText,language===id?{color:SPEAKING_ON_ACCENT}:null]}>{name}</Text></Pressable>)}</View>
  {error?<Notice tone="warning">{error}</Notice>:null}
  <Copy variant="caption" muted>AI 답변 1회를 써요. 원문은 질문을 만드는 데만 쓰고 저장하지 않아요.</Copy>
  <View style={{height:24}}/>
 </Page></SpeakingThemed>;
}
const s=StyleSheet.create({
 top:{flexDirection:'row',alignItems:'center',paddingTop:4},big:{fontSize:30,lineHeight:37,fontWeight:'800',letterSpacing:-.6},
 label:{fontSize:14,fontWeight:'700',marginTop:10},
 card:{borderRadius:16,padding:14,backgroundColor:'#1C1C1E',gap:4},link:{fontSize:15,minHeight:40},
 input:{minHeight:50,borderRadius:16,paddingHorizontal:14,fontSize:15,backgroundColor:'#1C1C1E'},
 segs:{flexDirection:'row',gap:6,padding:3,borderRadius:999,backgroundColor:'rgba(255,255,255,0.1)'},seg:{flex:1,minHeight:40,borderRadius:999,alignItems:'center',justifyContent:'center'},segText:{color:'#FFFFFF',fontSize:14,fontWeight:'700'},
 qRow:{flexDirection:'row',alignItems:'flex-start',gap:6,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'rgba(255,255,255,0.14)',paddingVertical:8},
 qInput:{flex:1,fontSize:15,lineHeight:22,fontWeight:'600',paddingVertical:6},remove:{width:44,height:44,alignItems:'center',justifyContent:'center'},
});
