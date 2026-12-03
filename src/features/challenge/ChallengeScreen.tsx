import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Image,Linking,Pressable,ScrollView,View} from 'react-native';
import {useIsFocused,usePreventRemove} from '@react-navigation/native';
import {createNativeStackNavigator} from '@react-navigation/native-stack';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {randomUUID} from 'expo-crypto';
import {useSession} from '../../hooks/useSession';
import {fetchYouTubeTranscript,youtubeVideoId} from '../../lib/youtubeTranscript';
import {splitKoSentences} from '../../lib/koRadio';
import {ThemeOverride,useTheme} from '../../theme/ThemeContext';
import {THEMES} from '../../theme/themes';
import {Action,CardView,Copy,Field,Link,Notice,Page} from '../routine/ui';
import {imitations,presentations,type ChallengeCard,type ChallengeKind} from './challengeCatalog';
import {ChallengeVideo} from './ChallengeVideo';
import {CustomImitation,imitationKey,readImitations,type SavedImitation} from './CustomImitation';
import {deleteAudioFile,saveAudioFile} from './challengeAudioFile';
import {useChallengeAudio} from './useChallengeAudio';

type Take={id:string;at:number};
type PracticeData={script?:string;takes:Take[]};
const empty:PracticeData={takes:[]};
type ChallengeRoutes={
 ChallengeLibrary:undefined;
 ChallengePractice:{cardId:string;kind:ChallengeKind};
 ChallengeAddImitation:undefined;
};
const ChallengeStack=createNativeStackNavigator<ChallengeRoutes>();

function Practice({card,kind,account,back}:{card:ChallengeCard;kind:ChallengeKind;account:string;back:()=>void}){
 const {colors:c}=useTheme(),focused=useIsFocused(),audio=useChallengeAudio();
 const key=`challenge.practice.v1:${account}:${card.id}`;
 const [saved,setSaved]=useState<PracticeData>(empty),[ready,setReady]=useState(false),[script,setScript]=useState('');
 const [showVideo,setShowVideo]=useState(false),[editing,setEditing]=useState(false),[full,setFull]=useState(false),[recall,setRecall]=useState(false),[index,setIndex]=useState(0);
 const [writing,setWriting]=useState(false),[deleting,setDeleting]=useState<string>(),[error,setError]=useState('');
 const [fetchingCaptions,setFetchingCaptions]=useState(false);
 const busy=useRef(false),captionRequest=useRef(0);
 const lines=useMemo(()=>saved.script===undefined?card.lines??[]:splitKoSentences(saved.script),[card.lines,saved.script]);
 const videoId=card.video?youtubeVideoId(card.video):null;
 const transcript=useRef<ScrollView>(null),rowOffsets=useRef<Record<number,number>>({});
 useEffect(()=>{if(kind==='imitation'&&!editing){const y=rowOffsets.current[index];if(y!==undefined)transcript.current?.scrollTo({y:Math.max(0,y-72),animated:true})}},[kind,index,full,editing]);

 useEffect(()=>{
  let live=true;
  AsyncStorage.getItem(key).then(raw=>{
   if(!live)return;
   const value=raw?JSON.parse(raw) as Partial<PracticeData>:empty;
   const stored=typeof value?.script==='string'?value.script:undefined;
   const takes=Array.isArray(value?.takes)?value.takes.filter(row=>row&&/^[a-z0-9-]+$/i.test(row.id)&&Number.isFinite(row.at)):[];
   setSaved({script:stored,takes});
   setScript(stored??card.lines?.join('\n')??'');
   setReady(true);
  }).catch(()=>{if(live)setError('저장한 대본과 녹음을 불러오지 못했어요. 화면을 다시 열어 주세요.')});
  return()=>{live=false;captionRequest.current++};
 },[key,card.lines]);

 const write=async(operation:()=>Promise<PracticeData>,after?:()=>void)=>{
  if(!ready||busy.current)return;
  busy.current=true;setWriting(true);setError('');
  try{setSaved(await operation());after?.()}
  catch{setError('변경 사항을 저장하지 못했어요. 다시 시도해 주세요.')}
  finally{busy.current=false;setWriting(false)}
 };
 const persist=async(next:PracticeData)=>{await AsyncStorage.setItem(key,JSON.stringify(next));return next};
 const saveScript=()=>void write(()=>persist({...saved,script:script.trim()}),()=>{setEditing(false);setIndex(0)});
 const loadCaptions=async()=>{
  if(!card.video||fetchingCaptions)return;
  const request=++captionRequest.current;
  setFetchingCaptions(true);setError('');
  try{
   const result=await fetchYouTubeTranscript(card.video);
   if(request!==captionRequest.current)return;
   if(!result.ok||!result.text.trim())throw new Error('caption unavailable');
   setScript(current=>current===script?result.text.trim().slice(0,12000):current);
  }catch{
   if(request===captionRequest.current)setError('영상 자막을 가져오지 못했어요. 원본에서 대본을 복사해 붙여 넣을 수 있어요.');
  }finally{
   if(request===captionRequest.current)setFetchingCaptions(false);
  }
 };
 const saveTake=()=>{
  const uri=audio.draft;
  if(!uri)return;
  void write(async()=>{
   const id=randomUUID();
   await saveAudioFile(uri,id);
   try{return await persist({...saved,takes:[{id,at:Date.now()},...saved.takes]})}
   catch(e){await deleteAudioFile(id).catch(()=>{});throw e;}
  },()=>{void audio.stopPlayback();audio.discardDraft()});
 };
 const removeTake=(id:string)=>void write(async()=>{
  await audio.stopPlayback();
  const next=await persist({...saved,takes:saved.takes.filter(take=>take.id!==id)});
  try{await deleteAudioFile(id)}catch(e){
   // Keep the recording available to retry when only the file removal fails.
   await persist(saved).catch(()=>setSaved(next));
   throw e;
  }
  return next;
 },()=>setDeleting(undefined));
 const openSource=(url:string)=>{
  void audio.stopPlayback();
  void Linking.openURL(url).catch(()=>setError('원본 주소를 열지 못했어요.'));
 };
 const listen=(path:string)=>{setShowVideo(false);void audio.play(path)};
 const record=()=>{setShowVideo(false);void audio.start()};
 const close=()=>{void audio.stopPlayback();back()};
 const recording=audio.phase!=='idle';
 usePreventRemove(writing||recording||!!audio.draft,()=>{});
 return <Page title={kind==='presentation'?'발표 따라 하기':'성대모사'} right={<Link label="목록" onPress={close} disabled={writing||recording||!!audio.draft}/> }>
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
   <Image source={card.cover} style={{width:64,height:64,borderRadius:14}} accessibilityIgnoresInvertColors/>
   <View style={{flex:1,minWidth:0,gap:3}}>
    <Copy variant="heading">{card.title}</Copy>
    <Copy muted size={13}>{card.description}</Copy>
   </View>
  </View>
  {videoId!==null?<Action secondary label={showVideo?'영상 닫기':'앱에서 원본 영상 보기'} disabled={recording} onPress={()=>{void audio.stopPlayback();setShowVideo(!showVideo)}}/>:null}
  {videoId!==null&&showVideo&&focused?<ChallengeVideo videoId={videoId} title={card.title}/>:null}
  {card.video?<Link label={card.sourceLabel??'YouTube 원본 열기'} disabled={recording} onPress={()=>openSource(card.video!)}/>:null}
  {card.source?<Link label={(!card.video&&card.sourceLabel)||'참고 자료 열기'} disabled={recording} onPress={()=>openSource(card.source!)}/>:null}
  {card.cue?<Copy variant="caption" muted>{card.cue}</Copy>:null}
  {card.note?<Copy variant="caption" muted>{card.note}</Copy>:null}
  <CardView>
   <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:8}}>
    <Copy variant="section">{lines.length?`${index+1} / ${lines.length} 문장`:'연습 대본'}</Copy>
    <Link label={editing?'편집 닫기':'대본 편집'} disabled={recording||!ready||writing||fetchingCaptions} onPress={()=>setEditing(!editing)}/>
   </View>
   {editing?<>
    <Field label="연습할 대본 붙여 넣기" value={script} onChangeText={setScript} multiline minHeight={116} maxLength={12000}/>
    {kind==='presentation'&&card.video&&!script.trim()?<Action secondary label={fetchingCaptions?'자막 가져오는 중…':'영상 자막 가져오기'} disabled={fetchingCaptions||writing} onPress={()=>void loadCaptions()}/>:null}
    <Action label="대본 저장" disabled={writing||fetchingCaptions} onPress={saveScript}/>
   </>:lines.length?<>
    {kind==='imitation'?<ScrollView ref={transcript} nestedScrollEnabled style={full?undefined:{maxHeight:320}} accessibilityLabel="장면 대본">
     {lines.map((line,i)=><Pressable key={i} accessibilityRole="button" accessibilityState={{selected:i===index}} onPress={()=>setIndex(i)} onLayout={e=>{rowOffsets.current[i]=e.nativeEvent.layout.y}}
      style={{minHeight:52,justifyContent:'center',paddingVertical:11,paddingHorizontal:8,borderBottomWidth:1,borderColor:c.border,backgroundColor:i===index?c.primarySoft:'transparent'}}>
      <Copy size={i===index?22:16} weight={i===index?'800':'600'} muted={i!==index}>{recall&&!full?'기억나는 문장을 말해 보세요.':line}</Copy>
     </Pressable>)}
    </ScrollView>:<View style={{backgroundColor:c.inputBg,borderRadius:16,padding:16,minHeight:80,justifyContent:'center'}}><Copy size={21} weight="700">{recall?'기억나는 문장을 말해 보세요.':lines[index]}</Copy></View>}
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
     <Link label="처음부터" onPress={()=>setIndex(0)}/>
     <Link label="이전 문장" disabled={index===0} onPress={()=>setIndex(i=>Math.max(0,i-1))}/>
     <Link label="다음 문장" disabled={index===lines.length-1} onPress={()=>setIndex(i=>Math.min(lines.length-1,i+1))}/>
    </View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
     <Link label={recall?'대본 보며 읽기':'기억에서 말하기'} onPress={()=>{setRecall(!recall);setFull(false);setIndex(0)}}/>
     <Link label={full?'전체 대본 닫기':'전체 대본 보기'} onPress={()=>setFull(!full)}/>
    </View>
    {full&&kind!=='imitation'?lines.map((line,i)=><Pressable key={i} accessibilityRole="button" accessibilityState={{selected:i===index}} onPress={()=>setIndex(i)}
     style={{minHeight:44,justifyContent:'center',borderRadius:10,paddingHorizontal:10,backgroundColor:i===index?c.primarySoft:c.inputBg}}><Copy>{`${i+1}. ${line}`}</Copy></Pressable>):null}
   </>:<Copy muted>원본을 보고 연습할 부분을 대본에 적어 보세요.</Copy>}
  </CardView>
  <CardView>
   <Copy variant="section">내 녹음</Copy>
   {audio.draft?<>
    <Action secondary label={audio.playing===audio.draft?'녹음 멈추기':'방금 녹음 듣기'} disabled={writing} onPress={()=>listen(audio.draft!)}/>
    <Action label="이 녹음 저장" disabled={!ready||writing||recording} onPress={saveTake}/>
    <Link label="방금 녹음 지우기" disabled={writing} onPress={()=>{void audio.stopPlayback();audio.discardDraft()}}/>
   </>:<Action icon="mic-outline" label={audio.phase==='recording'?'녹음 마치기':recording?'마이크 준비 중…':'녹음 시작'}
    disabled={writing||audio.phase==='starting'||audio.phase==='stopping'} onPress={audio.phase==='recording'?()=>void audio.finish():record}/>}
   {saved.takes.map(take=><View key={take.id} style={{gap:3,borderTopWidth:1,borderColor:c.border,paddingTop:10}}>
    <Copy variant="caption" muted>{new Date(take.at).toLocaleString('ko-KR')}</Copy>
    {deleting===take.id?<View style={{flexDirection:'row',gap:12}}>
     <Link label="이 녹음 삭제" disabled={writing} onPress={()=>removeTake(take.id)}/><Link label="취소" onPress={()=>setDeleting(undefined)}/>
    </View>:<View style={{flexDirection:'row',gap:12}}>
     <Link label={audio.playing===take.id?'멈추기':'저장한 녹음 듣기'} disabled={recording||writing} onPress={()=>listen(take.id)}/>
     <Link label="삭제" disabled={recording||writing} onPress={()=>setDeleting(take.id)}/>
    </View>}
   </View>)}
   {audio.error||error?<Notice tone="error">{audio.error||error}</Notice>:null}
  </CardView>
 </Page>;
}

function ChallengeLibrary(){
 const {colors:c}=useTheme(),{session,loading}=useSession();
 const [kind,setKind]=useState<ChallengeKind>('presentation');
 const account=session?.user.id??'local',key=imitationKey(account);
 const [saved,setSaved]=useState<{key:string;items:SavedImitation[]} | null>(null),[customError,setCustomError]=useState('');
 useEffect(()=>{
  if(loading||kind!=='imitation')return;
  let current=true;setCustomError('');
  AsyncStorage.getItem(key).then(readImitations).then(items=>{if(current)setSaved({key,items})}).catch(()=>{if(current)setCustomError('내 성대모사 목록을 불러오지 못했어요.')});
  return()=>{current=false};
 },[key,kind,loading]);
 const custom=saved?.key===key?saved.items:undefined;
 const saveCustom=async(item:SavedImitation)=>{
  if(!custom)throw new Error('저장된 목록을 먼저 불러와야 해요.');
  const items=[item,...custom];await AsyncStorage.setItem(key,JSON.stringify(items));setSaved({key,items});
 };
 const imitationCards=useMemo(()=>[...(custom??[]).map(item=>({...item,description:'내가 추가한 장면',lines:splitKoSentences(item.script),cover:require('../../../assets/challenge-covers/challenge-c05-c-act.webp')})),...imitations],[custom]);
 const cards=kind==='presentation'?presentations:imitationCards;
 return <ChallengeStack.Navigator screenOptions={{headerShown:false}}>
  <ChallengeStack.Screen name="ChallengeLibrary">{({navigation})=><Page title="챌린지">
  <View accessibilityRole="tablist" style={{flexDirection:'row',gap:6,backgroundColor:c.inputBg,borderRadius:16,padding:4}}>
   {([{id:'presentation',label:'발표 따라 하기'},{id:'imitation',label:'성대모사'}] as const).map(tab=><Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{selected:tab.id===kind}} aria-selected={tab.id===kind} onPress={()=>setKind(tab.id)}
    style={{flex:1,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:13,backgroundColor:kind===tab.id?c.primarySoft:c.inputBg}}><Copy weight={kind===tab.id?'800':'600'}>{tab.label}</Copy></Pressable>)}
  </View>
  {kind==='imitation'?<Action secondary label="내 성대모사 추가" disabled={!custom||loading} onPress={()=>navigation.navigate('ChallengeAddImitation')}/>:null}
  {kind==='imitation'&&customError?<Notice tone="warning">{customError}</Notice>:null}
  <View>
   {cards.map(card=><Pressable key={card.id} accessibilityRole="button" accessibilityLabel={card.title} disabled={loading} onPress={()=>navigation.navigate('ChallengePractice',{cardId:card.id,kind})} style={({pressed})=>({flexDirection:'row',alignItems:'center',minHeight:72,gap:12,paddingVertical:8,borderBottomWidth:1,borderBottomColor:c.border,opacity:pressed?.72:1})}>
    <Image source={card.cover} style={{width:52,height:52,borderRadius:11,backgroundColor:c.inputBg}} accessibilityIgnoresInvertColors/>
    <View style={{flex:1,minWidth:0,gap:3}}>
     <Copy size={15} weight="800">{card.title}</Copy>
     <Copy variant="caption" muted>{card.description}</Copy>
    </View>
   </Pressable>)}
  </View>
  </Page>}</ChallengeStack.Screen>
  <ChallengeStack.Screen name="ChallengePractice">{({navigation,route})=>{
   const {cardId,kind:practiceKind}=route.params;
   const card=(practiceKind==='presentation'?presentations:imitationCards).find(item=>item.id===cardId);
   return card&&!loading
    ? <Practice key={`${account}:${cardId}`} card={card} kind={practiceKind} account={account} back={navigation.goBack}/>
    : <Page title="챌린지">{loading?null:<Notice tone="warning">연습할 항목을 찾지 못했어요.</Notice>}</Page>;
  }}</ChallengeStack.Screen>
  <ChallengeStack.Screen name="ChallengeAddImitation">{({navigation})=><CustomImitation key={key} onClose={navigation.goBack} onSave={saveCustom}/>}</ChallengeStack.Screen>
 </ChallengeStack.Navigator>;
}

export function ChallengeScreen(){return <ThemeOverride theme={THEMES[0]}><ChallengeLibrary/></ThemeOverride>}
