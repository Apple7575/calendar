import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Pressable,StyleSheet,Text,TextInput,View} from 'react-native';
import {askLinkDigest,askLinkQuestions,askVideoNotes} from '../../lib/speakingApi';
import {canMakeDigest,makeSetDigest} from '../../lib/speakingLinkDigest';
import type {LinkDigest} from '../../../supabase/functions/_shared/speakingDigest';
import {DigestRow} from './SpeakingLinkDigestScreen';
import {canStartSpeaking,unsettledSpeaking} from '../../lib/speaking';
import {useSpeakingArchive} from '../../lib/speakingArchiveStore';
import {addLinkSet,answeredInSet,linkSets,loadLinkSets,makeSourceContext,removeLinkSet,setLinkSetDigest,setLinkSetPack,watchLinkSets,type SpeakingLinkSet} from '../../lib/speakingLinkSets';
import {addSpeakingPack,SPEAKING_PACK_LIMITS,speakingPacks,loadSpeakingPacks,type AddPackResult,type SpeakingPackLanguage} from '../../lib/speakingPacks';
import {fetchYouTubeTranscript,youtubeVideoId} from '../../lib/youtubeTranscript';
import {QUESTION_COUNTS,type QuestionCount} from '../../../supabase/functions/_shared/speakingQuestions';
import {RootScreenProps} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Copy,Icon,Notice,Page} from './ui';
import {GlassButton} from './radio/GlassButton';
import {SpeakingThemed,SPEAKING_ACCENT,SPEAKING_ON_ACCENT} from './speaking/speakingTheme';
import {SectionHead,SpeakPill} from './speaking/SpeakingRows';

type Busy=''|'fetching'|'watching'|'asking'|'saving';
const L=SPEAKING_PACK_LIMITS;
const packProblem=(made:Exclude<AddPackResult,{ok:true}>)=>made.problem==='tooManyPacks'?'내 질문 묶음은 '+L.maxPacks+'개까지예요. 묶음 관리에서 하나를 지운 뒤 다시 눌러 주세요.':made.problem==='name'?'묶음 제목은 '+L.nameChars+'자까지예요.':made.problem==='tooLongLine'?'질문 하나는 '+L.questionChars+'자까지예요.':'묶음을 저장하지 못했어요. 다시 눌러 주세요.';
const shortDate=(iso:string)=>{const d=new Date(iso);return Number.isNaN(d.getTime())?'':(d.getMonth()+1)+'/'+d.getDate()};

/**
 * 11/19(#JD9VT) 저장한 링크 질문: 링크로 만든 질문 묶음마다 질문 전체와 답했는지(✓)를 보여 주고, 안 한 질문은 바로 답한다.
 * 묶음이 꽉 차 내 질문 묶음으로 못 만든 것은 [묶음으로 만들고 답하기]로 나중에 만든다.
 */
function SavedLinkSets({sets,startable,making,onAnswer,onMakePack,onRemove,onRead,onMakeDigest}:{sets:SpeakingLinkSet[];startable:boolean;/** 지금 AI 정리를 만드는 묶음 id. */making:string|null;onRead:(set:SpeakingLinkSet)=>void;onMakeDigest:(set:SpeakingLinkSet)=>void;onAnswer:(set:SpeakingLinkSet,q:string)=>void;onMakePack:(set:SpeakingLinkSet)=>void;onRemove:(set:SpeakingLinkSet)=>void}){
 const {archive}=useSpeakingArchive(),{colors:c}=useTheme();
 const [open,setOpen]=useState<string|null>(null),[asking,setAsking]=useState<string|null>(null);
 if(!sets.length)return null;
 const shown=open??sets[0].id;
 return <View testID="saved-link-sets">
  <SectionHead title="저장한 링크 질문" count={String(sets.length)}/>
  <Copy variant="caption" muted>링크로 만든 질문은 여기에 남아요. 하나에 답한 뒤에도 나머지 질문을 이어서 답할 수 있어요.</Copy>
  {sets.map(set=>{
   const done=answeredInSet(set,archive),n=done.filter(Boolean).length,on=shown===set.id;
   return <View key={set.id} testID={'link-set:'+set.id} style={s.setCard}>
    <Pressable accessibilityRole="button" accessibilityLabel={set.title+(on?' 접기':' 펼치기')} accessibilityState={{expanded:on}} onPress={()=>setOpen(on?'':set.id)} style={s.setHead}>
     <View style={{flex:1,minWidth:0}}>
      <Text numberOfLines={1} style={[s.setTitle,{color:c.text}]}>{set.title}</Text>
      <Text numberOfLines={1} style={[s.setMeta,{color:c.textMuted}]}>{[shortDate(set.at),set.questions.length+'문항','답한 질문 '+n+'개'].filter(Boolean).join(' · ')}</Text>
     </View>
     <Icon name={on?'chevron-up':'chevron-down'} size={18} color={c.textMuted}/>
    </Pressable>
    {on?<>
     {/* 11/20 #5DSYE: 정리가 있으면 읽기, 없는 옛 묶음은 눌러서 만든다(재료가 없으면 줄을 숨긴다). */}
     {set.digest||making===set.id||canMakeDigest(set)?<View style={{marginBottom:6}}><DigestRow testID={'link-digest-row:'+set.id} state={set.digest?'ready':making===set.id?'busy':'make'} onRead={()=>onRead(set)} onMake={making?undefined:()=>onMakeDigest(set)}/></View>:null}
     {set.questions.map((q,i)=><View key={i} testID={'link-q:'+set.id+':'+i+(done[i]?':done':'')} style={s.setRow}>
      <Text accessibilityLabel={done[i]?'답함':'아직 안 함'} style={[s.mark,{color:done[i]?'#7AD68A':c.textMuted}]}>{done[i]?'✓':'·'}</Text>
      <Text style={[s.setQ,{color:done[i]?c.textMuted:c.text}]}>{q}</Text>
      {set.packId?<SpeakPill icon={done[i]?'refresh':'mic'} text={done[i]?'다시':'답하기'} label={q+(done[i]?' 다시 답하기':' 답하기')} disabled={!startable} onPress={()=>onAnswer(set,q)}/>:null}
     </View>)}
     {!set.packId?<View style={{marginTop:6,alignSelf:'flex-start'}}><SpeakPill icon="albums-outline" text="묶음으로 만들고 답하기" label={set.title+' 묶음으로 만들기'} disabled={!startable} onPress={()=>onMakePack(set)}/></View>:null}
     <View style={s.setFoot}>
      {asking===set.id?<>
       <Text style={[s.setMeta,{color:c.textMuted,flex:1}]}>목록에서만 빠져요. 내 질문 묶음과 기록은 그대로예요.</Text>
       <Pressable accessibilityRole="button" accessibilityLabel={set.title+' 정말 빼기'} onPress={()=>{setAsking(null);onRemove(set)}} hitSlop={8}><Text style={s.danger}>빼기</Text></Pressable>
       <Pressable accessibilityRole="button" accessibilityLabel="취소" onPress={()=>setAsking(null)} hitSlop={8}><Text style={[s.setMeta,{color:c.text}]}>취소</Text></Pressable>
      </>:<Pressable accessibilityRole="button" accessibilityLabel={set.title+' 목록에서 빼기'} onPress={()=>setAsking(set.id)} hitSlop={8}><Text style={[s.setMeta,{color:c.textMuted}]}>목록에서 빼기</Text></Pressable>}
     </View>
    </>:null}
   </View>;
  })}
 </View>;
}

/**
 * 10-③. 링크로 질문 만들기: 링크(유튜브는 기기에서 자막을 읽음, 글은 내용을 붙여 넣음) → 서버 AI가 질문 3/5/10개 → 빼기·고치기 → 내 질문 묶음으로 저장하고 시작.
 * 링크 글은 배움 링크 목록에 저장하지 않는다. 서버가 아직 옛 버전이면 "아직 준비 중이에요"만 보여 준다.
 */
export function SpeakingLinkQuestionsScreen({navigation}:RootScreenProps<'SpeakingLinkQuestions'>){
 const {data,dayKey,ready}=useRoutine(),{colors:c}=useTheme();
 const [saved,setSaved]=useState<SpeakingLinkSet[]>([]);
 const refresh=useCallback(()=>setSaved(linkSets().slice()),[]);
 useEffect(()=>{let on=true;void loadLinkSets().then(()=>{if(on)refresh()});const off=watchLinkSets(()=>{if(on)refresh()});return()=>{on=false;off()}},[refresh]);
 // 11/20 #5DSYE AI 정리: 질문과 같이(따로, 동시에) 받는다. 'none'은 옛 서버(줄을 숨김), 'failed'는 다시 만들 수 있다.
 const [digest,setDigest]=useState<LinkDigest|null>(null),[digestState,setDigestState]=useState<'none'|'busy'|'ready'|'failed'>('none'),[making,setMaking]=useState<string|null>(null),[info,setInfo]=useState('');
 const digestRun=useRef(0),digestWait=useRef<Promise<LinkDigest|null|undefined>|null>(null);
 /** 정리를 받는다. 질문을 막지 않게 기다리지 않고, 끝나면 화면에(이미 저장했으면 그 묶음에) 붙인다. */
 const startDigest=(source:string,name:string)=>{
  const run=++digestRun.current;setDigest(null);setDigestState('busy');
  // null: 옛 서버(준비 중), undefined: 실패.
  const wait=askLinkDigest(dayKey,{source,...(name?{title:name}:{})}).then(d=>d,()=>undefined);
  digestWait.current=wait;
  void wait.then(d=>{if(digestRun.current!==run)return;setDigest(d??null);setDigestState(d?'ready':d===null?'none':'failed')});
 };
 const dropDigest=()=>{digestRun.current++;digestWait.current=null;setDigest(null);setDigestState('none')};
 // 만든 질문의 원문(요약·발췌)을 저장할 때 같이 남긴다(피드백이 영상·글의 뜻을 보게).
 const origin=useRef<{source:string;name:string;summary?:string}|null>(null);
 const startable=ready&&(!data||(!unsettledSpeaking(data)&&canStartSpeaking(data)));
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
    if(got.ok){source=got.text;name=got.title}
    else{
     // 11/19 자막이 없거나 막힌 영상: AI(Gemini)가 영상을 직접 보고 내용을 정리한다.
     const id=youtubeVideoId(url.trim());
     let notes:{title:string;text:string}|null=null;
     if(id){
      setBusy('watching');
      try{notes=await askVideoNotes(dayKey,id)}
      catch(e){setNeedText(true);setError(e instanceof Error?e.message:'영상 내용을 읽지 못했어요. 기억나는 내용을 붙여 넣어 주세요.');return}
     }
     if(!notes){setNeedText(true);setError(got.reason==='network'?'영상을 불러오지 못했어요. 내용을 붙여 넣어도 돼요.':'자막을 찾지 못했어요. 기억나는 내용을 붙여 넣어 주세요.');return}
     source=notes.text;name=got.title||notes.title;
    }
   }
   setBusy('asking');
   const asked=askLinkQuestions(dayKey,{source,count,language:language==='en'?'en-US':'ko-KR',...(name?{title:name}:{})});
   startDigest(source,name);
   let made:Awaited<typeof asked>;
   try{made=await asked}catch(e){dropDigest();throw e}
   origin.current={source,name,summary:made.summary};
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
   // 묶음이 꽉 차도 만든 질문은 '저장한 링크 질문'에 남긴다(묶음은 나중에 만들 수 있다).
   if(!made.ok&&made.problem!=='tooManyPacks'){setError(packProblem(made));return}
   const o=origin.current,context=o?makeSourceContext({title:o.name||title,summary:o.summary,source:o.source}):undefined;
   const kept=await addLinkSet({title:title.trim(),language,questions:made.ok?made.pack.questions:list,...(url.trim()?{url:url.trim().slice(0,500)}:{}),...(made.ok?{packId:made.pack.id}:{}),...(context?{context}:{}),...(digest?{digest}:{})});
   // 정리가 아직 오는 중이면, 도착했을 때 이 묶음에 붙인다(말하기 화면으로 넘어간 뒤에도).
   const wait=digestWait.current;if(kept&&!digest&&wait)void wait.then(d=>{if(d)void setLinkSetDigest(kept.id,d)});
   refresh();
   if(!made.ok){setError(packProblem(made)+' 만든 질문은 아래 저장한 링크 질문에 남겨 두었어요.');setQuestions(null);return}
   navigation.replace('SpeakingSession',{topicId:made.pack.id,question:made.pack.questions[0]});
  }finally{setBusy('');working.current=false}
 };
 const answer=(set:SpeakingLinkSet,q:string)=>{if(set.packId)navigation.navigate('SpeakingSession',{topicId:set.packId,question:q})};
 const makePack=async(set:SpeakingLinkSet)=>{
  if(busy||working.current)return;
  working.current=true;setError('');
  try{
   await loadSpeakingPacks();
   const made=await addSpeakingPack({name:set.title.slice(0,L.nameChars),language:set.language,text:set.questions.join('\n')});
   if(!made.ok){setError(packProblem(made));return}
   await setLinkSetPack(set.id,made.pack.id);refresh();
   navigation.navigate('SpeakingSession',{topicId:made.pack.id,question:made.pack.questions[0]});
  }finally{working.current=false}
 };
 const readDigest=(name:string,d:LinkDigest,link?:string)=>navigation.navigate('SpeakingLinkDigest',{title:name,digest:d,...(link?{url:link}:{})});
 /** 저장된 옛 묶음(정리 없음): 눌렀을 때 만든다. 만들면 바로 읽는 화면으로 간다. */
 const makeDigest=async(set:SpeakingLinkSet)=>{
  if(making||busy||working.current)return;
  setMaking(set.id);setError('');setInfo('');
  try{
   const made=await makeSetDigest(dayKey,set);
   if(!made.ok){setError(made.message);return}
   refresh();
   if(made.thin)setInfo('원문 전체가 이 폰에 남아 있지 않아, 저장해 둔 짧은 요약으로 정리했어요.');
   readDigest(set.title,made.digest,set.url);
  }finally{setMaking(null)}
 };
 const remove=async(set:SpeakingLinkSet)=>{if(await removeLinkSet(set.id))refresh();else setError('목록에서 빼지 못했어요. 다시 눌러 주세요.')};
 const back=()=>{if(questions&&!busy){setQuestions(null);dropDigest();return}navigation.goBack()};
 const header=<><View style={s.top}><GlassButton icon="chevron-back" label="뒤로" onPress={back}/></View><Text accessibilityRole="header" style={[s.big,{color:c.text}]}>링크로 질문 만들기</Text></>;
 const chip=(on:boolean)=>[s.seg,on?{backgroundColor:SPEAKING_ACCENT}:null];

 if(questions){
  const full=speakingPacks().length>=L.maxPacks;
  return <SpeakingThemed><Page title="링크로 질문 만들기" showHeader={false} footer={<SpeakPill big tone="white" icon="mic" text={busy==='saving'?'저장하는 중…':'묶음으로 저장하고 시작'} label="묶음으로 저장하고 시작" disabled={!!busy||!title.trim()||!questions.some(q=>q.trim())} onPress={()=>void save()}/>}>
   {header}
   <Text style={[s.label,{color:c.text}]}>묶음 제목</Text>
   <TextInput accessibilityLabel="묶음 제목" value={title} onChangeText={setTitle} maxLength={L.nameChars} style={[s.input,{color:c.text}]} selectionColor={SPEAKING_ACCENT} keyboardAppearance="dark"/>
   {full?<Notice tone="warning">{'내 질문 묶음은 '+L.maxPacks+'개까지예요. 묶음 관리에서 하나를 지운 뒤 저장해 주세요.'}</Notice>:null}
   {digestState!=='none'?<DigestRow testID="made-digest-row" state={digestState==='ready'?'ready':digestState==='busy'?'busy':'make'} onRead={()=>{if(digest)readDigest(title.trim()||'AI 정리',digest,url.trim()||undefined)}} onMake={()=>{const o=origin.current;if(o)startDigest(o.source,o.name)}}/>:null}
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
 return <SpeakingThemed><Page title="링크로 질문 만들기" showHeader={false} footer={<SpeakPill big tone="white" icon="sparkles" text={busy==='fetching'?'자막 가져오는 중…':busy==='watching'?'AI가 영상 보는 중…':busy==='asking'?'AI가 질문 만드는 중…':'질문 만들기'} label="질문 만들기" disabled={!canAsk} onPress={()=>void ask()}/>}>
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
  {info?<Notice tone="info">{info}</Notice>:null}
  <Copy variant="caption" muted>질문 만들기와 AI 정리에 AI 답변을 1회씩 써요. 원문 전체는 저장하지 않고, 짧은 요약과 AI 정리만 이 폰에 남겨요.</Copy>
  <SavedLinkSets sets={saved} startable={startable} making={making} onRead={set=>{if(set.digest)readDigest(set.title,set.digest,set.url)}} onMakeDigest={set=>void makeDigest(set)} onAnswer={answer} onMakePack={set=>void makePack(set)} onRemove={set=>void remove(set)}/>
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
 setCard:{borderRadius:16,padding:12,backgroundColor:'#1C1C1E',marginTop:8,gap:2},setHead:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44},
 setTitle:{fontSize:15,fontWeight:'700'},setMeta:{fontSize:12,fontWeight:'600'},
 setRow:{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:8,borderTopWidth:StyleSheet.hairlineWidth,borderColor:'rgba(255,255,255,0.14)'},
 mark:{width:16,fontSize:15,fontWeight:'800',textAlign:'center'},setQ:{flex:1,fontSize:14,lineHeight:20,fontWeight:'600'},
 setFoot:{flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:14,marginTop:6,minHeight:32},danger:{color:'#FF8A80',fontSize:13,fontWeight:'700'},
 qInput:{flex:1,fontSize:15,lineHeight:22,fontWeight:'600',paddingVertical:6},remove:{width:44,height:44,alignItems:'center',justifyContent:'center'},
});
