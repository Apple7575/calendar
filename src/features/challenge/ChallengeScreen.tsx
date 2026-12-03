import React,{useEffect,useRef,useState} from 'react';
import {Image,Linking,Pressable,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {randomUUID} from 'expo-crypto';
import {useSession} from '../../hooks/useSession';
import {youtubeVideoId} from '../../lib/youtubeTranscript';
import {ThemeOverride,useTheme} from '../../theme/ThemeContext';
import {THEMES} from '../../theme/themes';
import {Action,CardView,Copy,Field,Link,Notice,Page} from '../routine/ui';
import {imitations,presentations,type ChallengeCard,type ChallengeKind} from './challengeCatalog';
import {ChallengeVideo} from './ChallengeVideo';
import {deleteAudioFile,saveAudioFile} from './challengeAudioFile';
import {useChallengeAudio} from './useChallengeAudio';

type Take={id:string;at:number};
type PracticeData={script?:string;takes:Take[]};
const empty:PracticeData={takes:[]};

function Practice({card,kind,account,back}:{card:ChallengeCard;kind:ChallengeKind;account:string;back:()=>void}){
 const {colors:c}=useTheme(),focused=useIsFocused(),audio=useChallengeAudio();
 const key=`challenge.practice.v1:${account}:${card.id}`;
 const [saved,setSaved]=useState<PracticeData>(empty),[ready,setReady]=useState(false),[script,setScript]=useState('');
 const [showVideo,setShowVideo]=useState(false),[editing,setEditing]=useState(false),[full,setFull]=useState(false),[recall,setRecall]=useState(false),[index,setIndex]=useState(0);
 const [writing,setWriting]=useState(false),[deleting,setDeleting]=useState<string>(),[error,setError]=useState('');
 const busy=useRef(false);
 const lines=saved.script===undefined?card.lines??[]:saved.script.split(/\r?\n/).map(line=>line.trim()).filter(Boolean);
 const videoId=card.video?youtubeVideoId(card.video):null;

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
  return()=>{live=false};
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
  await deleteAudioFile(id);
  return persist({...saved,takes:saved.takes.filter(take=>take.id!==id)});
 },()=>setDeleting(undefined));
 const openSource=(url:string)=>{
  void audio.stopPlayback();
  void Linking.openURL(url).catch(()=>setError('원본 주소를 열지 못했어요.'));
 };
 const listen=(path:string)=>{setShowVideo(false);void audio.play(path)};
 const record=()=>{setShowVideo(false);void audio.start()};
 const close=()=>{void audio.stopPlayback();back()};
 const recording=audio.phase!=='idle';
 return <Page title={kind==='presentation'?'발표 따라 하기':'성대모사'} right={<Link label="목록" onPress={close} disabled={writing||recording||!!audio.draft}/> }>
  <View style={{alignItems:'center',gap:10}}>
   <Image source={card.cover} style={{width:174,height:174,borderRadius:20}} accessibilityIgnoresInvertColors/>
   <Copy variant="heading" style={{textAlign:'center'}}>{card.title}</Copy>
   <Copy muted style={{textAlign:'center'}}>{card.description}</Copy>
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
    <Link label={editing?'편집 닫기':'대본 편집'} disabled={recording||!ready||writing} onPress={()=>setEditing(!editing)}/>
   </View>
   {editing?<>
    <Field label="연습할 문장을 한 줄씩 입력" value={script} onChangeText={setScript} multiline minHeight={116} maxLength={12000}/>
    <Action label="대본 저장" disabled={writing} onPress={saveScript}/>
   </>:lines.length?<>
    <View style={{backgroundColor:c.inputBg,borderRadius:16,padding:16,minHeight:80,justifyContent:'center'}}><Copy size={21} weight="700">{recall?'기억나는 문장을 말해 보세요.':lines[index]}</Copy></View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
     <Link label="처음부터" onPress={()=>setIndex(0)}/>
     <Link label="이전 문장" disabled={index===0} onPress={()=>setIndex(i=>Math.max(0,i-1))}/>
     <Link label="다음 문장" disabled={index===lines.length-1} onPress={()=>setIndex(i=>Math.min(lines.length-1,i+1))}/>
    </View>
    <View style={{flexDirection:'row',flexWrap:'wrap',gap:10}}>
     <Link label={recall?'대본 보며 읽기':'기억에서 말하기'} onPress={()=>{setRecall(!recall);setFull(false);setIndex(0)}}/>
     <Link label={full?'전체 대본 닫기':'전체 대본 보기'} onPress={()=>setFull(!full)}/>
    </View>
    {full?lines.map((line,i)=><Pressable key={i} accessibilityRole="button" accessibilityState={{selected:i===index}} onPress={()=>setIndex(i)}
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
 const [kind,setKind]=useState<ChallengeKind>('presentation'),[selected,setSelected]=useState<ChallengeCard>();
 if(selected&&!loading)return <Practice key={`${session?.user.id??'local'}:${selected.id}`} card={selected} kind={kind} account={session?.user.id??'local'} back={()=>setSelected(undefined)}/>;
 const cards=kind==='presentation'?presentations:imitations;
 return <Page title="챌린지">
  <View accessibilityRole="tablist" style={{flexDirection:'row',gap:6,backgroundColor:c.inputBg,borderRadius:16,padding:4}}>
   {([{id:'presentation',label:'발표 따라 하기'},{id:'imitation',label:'성대모사'}] as const).map(tab=><Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{selected:tab.id===kind}} onPress={()=>setKind(tab.id)}
    style={{flex:1,minHeight:44,alignItems:'center',justifyContent:'center',borderRadius:13,backgroundColor:kind===tab.id?c.primarySoft:c.inputBg}}><Copy weight={kind===tab.id?'800':'600'}>{tab.label}</Copy></Pressable>)}
  </View>
  <View style={{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:20}}>
   {cards.map(card=><Pressable key={card.id} accessibilityRole="button" accessibilityLabel={card.title} onPress={()=>setSelected(card)} style={({pressed})=>({width:'48.5%',gap:6,opacity:pressed?.72:1})}>
    <Image source={card.cover} style={{width:'100%',aspectRatio:1,borderRadius:16,backgroundColor:c.inputBg}} accessibilityIgnoresInvertColors/>
    <Copy size={15} weight="800">{card.title}</Copy>
    <Copy variant="caption" muted>{card.description}</Copy>
   </Pressable>)}
  </View>
 </Page>;
}

export function ChallengeScreen(){return <ThemeOverride theme={THEMES[0]}><ChallengeLibrary/></ThemeOverride>}
