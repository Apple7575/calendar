import React,{useRef,useState} from 'react';
import {ActivityIndicator,Pressable,Text,TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {fetchYouTubeTimedTranscript,youtubeVideoId} from '../../lib/youtubeTranscript';
import {askVideoTranscript,SpeakingLimitError} from '../../lib/speakingApi';
import {useRoutine} from '../routine/RoutineProvider';
import {clock,estimateSeconds,importAsMine,newId,partsFromTimed,type CreatorScript,type ScriptPart} from './creatorModel';
import {saveScript} from './creatorStore';
import {Button,CreatorScreen,KindBadge,Label,NavBar,Notice,SectionTitle} from './CreatorParts';
import {radius,type,useCreatorColors,WARN} from './creatorStyle';

type Props=NativeStackScreenProps<RootStackParamList,'CreatorFollow'>;
type Phase='idle'|'captions'|'ai'|'done'|'error';
type Got={title:string;videoId:string;via:'captions'|'ai';parts:ScriptPart[];originalSeconds:number};
const PREVIEW=4;

/** 시안 2: 링크 → 기기에서 자막(시각 포함) → 없으면 서버가 AI로 받아 적기. 따라 하기 대본은 비공개 연습용. */
export function CreatorFollowScreen({navigation}:Props){
 const c=useCreatorColors(),{dayKey}=useRoutine();
 const [url,setUrl]=useState(''),[phase,setPhase]=useState<Phase>('idle'),[noCaptions,setNoCaptions]=useState(false);
 const [got,setGot]=useState<Got|null>(null),[error,setError]=useState(''),[all,setAll]=useState(false),[saving,setSaving]=useState(false);
 const savedId=useRef<string|null>(null),run=useRef(0);

 async function fetchFor(link:string){
  const id=youtubeVideoId(link);
  if(!id){setPhase('error');setError('유튜브 영상 링크를 붙여 넣어 주세요. 예: youtube.com/shorts/…');return}
  const token=++run.current;savedId.current=null;
  setGot(null);setError('');setAll(false);setNoCaptions(false);setPhase('captions');
  const r=await fetchYouTubeTimedTranscript(link).catch(()=>({ok:false as const,reason:'network' as const}));
  if(token!==run.current)return;
  if(r.ok&&r.lines.length){
   const parts=partsFromTimed(r.lines),last=r.lines[r.lines.length-1];
   setGot({title:r.title||'따라 하기 대본',videoId:id,via:'captions',parts,originalSeconds:Math.round(last.start+estimateSeconds(last.text))});
   setPhase('done');return;
  }
  setNoCaptions(true);setPhase('ai');
  try{
   const t=await askVideoTranscript(dayKey,id);
   if(token!==run.current)return;
   if(!t){setPhase('error');setError('AI 받아 적기는 아직 준비 중이에요. 내 대본 쓰기에서 대본을 직접 붙여 넣을 수 있어요.');return}
   const parts=partsFromTimed(t.segments.map(s=>({start:s.start,text:s.text})));
   const last=t.segments[t.segments.length-1];
   setGot({title:t.title||('title' in r&&r.title)||'따라 하기 대본',videoId:id,via:'ai',parts,originalSeconds:Math.round(Math.max(last.end,last.start))});
   setPhase('done');
  }catch(e){
   if(token!==run.current)return;
   setPhase('error');setError(e instanceof SpeakingLimitError?e.message:e instanceof Error&&e.message?e.message:'대본을 만들지 못했어요. 잠시 뒤 다시 해 주세요.');
  }
 }
 async function paste(){
  try{const text=await require('expo-clipboard').getStringAsync();if(typeof text==='string'&&text.trim()){setUrl(text.trim());void fetchFor(text.trim())}}catch{}
 }
 function followScript():CreatorScript{
  const now=new Date().toISOString();
  return {id:savedId.current??newId('s'),title:got!.title,kind:'follow',parts:got!.parts,source:{videoId:got!.videoId,title:got!.title,via:got!.via,originalSeconds:got!.originalSeconds},createdAt:now,updatedAt:now};
 }
 async function keep(then:(s:CreatorScript)=>void){
  if(!got||saving)return;setSaving(true);
  try{const s=await saveScript(followScript());savedId.current=s.id;then(s)}
  catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요.')}
  finally{setSaving(false)}
 }
 async function importMine(){
  if(!got||saving)return;setSaving(true);
  try{const mine=await saveScript(importAsMine(followScript()));navigation.replace('CreatorScript',{id:mine.id})}
  catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요.')}
  finally{setSaving(false)}
 }

 const loading=phase==='captions'||phase==='ai';
 const step=(icon:React.ComponentProps<typeof Ionicons>['name']|'spin',title:string,sub:string,tone?:'skip'|'warn')=>
  <View key={title} style={{flexDirection:'row',gap:12,alignItems:'center',paddingVertical:12,borderBottomWidth:1,borderBottomColor:c.line}}>
   {icon==='spin'?<ActivityIndicator color={c.text2} accessibilityLabel="가져오는 중"/>:<Ionicons name={icon} size={20} color={tone==='warn'?WARN:tone==='skip'?c.text3:c.text}/>}
   <View style={{flex:1}}><Text style={[type.body,{color:tone==='skip'?c.text3:c.text}]}>{title}</Text><Text style={[type.caption,{color:c.text2}]}>{sub}</Text></View>
  </View>;
 const steps=phase==='idle'||(phase==='error'&&!noCaptions&&!got)?null:<View style={{marginTop:14,borderTopWidth:1,borderTopColor:c.line}}>
  {step('checkmark-circle','영상 찾음','유튜브 링크')}
  {phase==='captions'?step('spin','자막 가져오는 중','몇 초면 끝나요'):noCaptions?step('alert-circle-outline','자막이 없어요','AI가 대신 받아 적어요','warn'):step('checkmark-circle','자막 가져왔어요',`${got?.parts.length??0}줄`)}
  {phase==='captions'?step('ellipse-outline','AI가 영상 보기','자막이 없을 때만 해요','skip')
   :noCaptions?(phase==='ai'?step('spin','AI가 영상을 보고 받아 적는 중','1분쯤 걸려요'):got?step('checkmark-circle','AI가 영상을 보고 받아 적었어요',`${got.parts.length}줄`):step('close-circle-outline','AI가 받아 적지 못했어요','아래 안내를 봐 주세요','warn'))
   :step('remove-circle-outline','AI가 영상 보기','자막이 있어서 건너뛰었어요','skip')}
 </View>;
 const shown=got?(all?got.parts:got.parts.slice(0,PREVIEW)):[];

 return <CreatorScreen nav={<NavBar title="링크로 따라 하기" icon="close" label="닫기" onBack={()=>navigation.goBack()}/>}
  floating={loading?<Button kind="sec" disabled label="대본을 만드는 중이에요" onPress={()=>{}}/>
   :got?<View style={{gap:8}}>
    <Button label="이 대본으로 연습하기" icon="videocam" busy={saving} onPress={()=>void keep(s=>navigation.replace('CreatorRecord',{scriptId:s.id}))}/>
    <Button kind="sec" label="내 대본으로 가져와 고치기" icon="create-outline" disabled={saving} onPress={()=>void importMine()}/>
   </View>
   :<Button label="대본 가져오기" icon="download-outline" disabled={!url.trim()} onPress={()=>void fetchFor(url)}/>}>
  <Label>유튜브 영상 링크</Label>
  <View style={{flexDirection:'row',alignItems:'center',gap:8,height:52,paddingLeft:12,borderRadius:radius.field,backgroundColor:c.surface,borderWidth:1,borderColor:c.line}}>
   <Ionicons name="link-outline" size={18} color={c.text2}/>
   <TextInput accessibilityLabel="유튜브 영상 링크" value={url} onChangeText={setUrl} placeholder="youtube.com/shorts/…" placeholderTextColor={c.text3} autoCapitalize="none" autoCorrect={false} keyboardType="url"
    returnKeyType="go" onSubmitEditing={()=>void fetchFor(url)} style={[type.text,{flex:1,color:c.text}]}/>
   <Button kind="txt" small label="붙여넣기" onPress={()=>void paste()}/>
  </View>
  {steps}
  {phase==='error'&&error?<View style={{marginTop:12}}><Notice tone="error">{error}</Notice></View>:null}
  {got?<>
   <SectionTitle title="대본 미리 보기" detail={got.via==='captions'?'자막에서 가져옴':'AI가 받아 적음'}/>
   <Text style={[type.body,{color:c.text}]}>{got.title}</Text>
   <View style={{flexDirection:'row',alignItems:'center',gap:8,marginTop:4,marginBottom:8}}><KindBadge kind="follow"/><Text style={[type.caption,{color:c.text2}]}>{clock(got.originalSeconds)} · {got.parts.length}줄</Text></View>
   <View style={{borderTopWidth:1,borderTopColor:c.line}}>
    {shown.map(p=><View key={p.id} style={{flexDirection:'row',gap:12,paddingVertical:10,borderBottomWidth:1,borderBottomColor:c.line}}>
     <Text style={[type.caption,{color:c.text3,width:40,fontVariant:['tabular-nums']}]}>{clock(p.at??0)}</Text>
     <Text style={[type.text,{color:c.text,flex:1}]}>{p.text}</Text>
    </View>)}
   </View>
   {got.parts.length>PREVIEW?<Pressable accessibilityRole="button" onPress={()=>setAll(a=>!a)} style={{flexDirection:'row',alignItems:'center',gap:4,height:40}}>
    <Text style={{fontSize:14,fontWeight:'600',color:c.text}}>{all?'접기':'전체 대본 보기'}</Text><Ionicons name={all?'chevron-up':'chevron-down'} size={16} color={c.text}/>
   </Pressable>:null}
   <View style={{gap:8,marginTop:8}}>
    {got.via==='ai'?<Notice tone="warn">AI가 받아 적어서 틀린 곳이 있을 수 있어요. 읽기 전에 한 번 봐 주세요. 대본 화면에서 줄마다 고칠 수 있어요.</Notice>:null}
    <Notice icon="lock-closed-outline"><Text style={[type.caption,{color:c.text}]}>연습용이에요. 공개로 올리지 않아요.{'\n'}<Text style={{color:c.text2,fontWeight:'600'}}>찍은 영상은 사진 앱에만 저장돼요.</Text></Text></Notice>
    {error&&phase==='done'?<Notice tone="error">{error}</Notice>:null}
   </View>
  </>:null}
 </CreatorScreen>;
}
