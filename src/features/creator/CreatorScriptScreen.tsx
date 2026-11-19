import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Alert,Pressable,Text,TextInput,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import type {NativeStackScreenProps} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {askScriptPolish,SpeakingLimitError} from '../../lib/speakingApi';
import {useRoutine} from '../routine/RoutineProvider';
import {clock,LIMITS,newId,partsFromPolish,partTimings,SHORTS_MAX_SECONDS,type CreatorScript,type ScriptPart} from './creatorModel';
import {deleteScript,saveScript,useCreator} from './creatorStore';
import {Button,CreatorScreen,KindBadge,Label,NavBar,Notice,SectionTitle} from './CreatorParts';
import {PINK,radius,type,useCreatorColors} from './creatorStyle';

type Props=NativeStackScreenProps<RootStackParamList,'CreatorScript'>;
const POLISH_SECONDS=50;
const blankMine=():CreatorScript=>{const now=new Date().toISOString();return {id:newId('s'),title:'',kind:'mine',parts:[],notes:'',createdAt:now,updatedAt:now}};
const threeParts=():ScriptPart[]=>[{id:newId('p'),label:'훅',text:''},{id:newId('p'),label:'본론',text:''},{id:newId('p'),label:'마무리',text:''}];
const partLabel=(p:ScriptPart)=>p.label==='훅'?'훅 · 처음 3초':p.label==='마무리'?'마무리 한 줄':p.label;

/** 시안 3: 내 대본 쓰기·고치기. 따라 하기 대본도 여기서 줄마다 고친다. AI 다듬기는 누를 때만. */
export function CreatorScriptScreen({navigation,route}:Props){
 const c=useCreatorColors(),{dayKey}=useRoutine(),{state,ready}=useCreator();
 const id=route.params?.id,stored=id?state.scripts.find(s=>s.id===id):undefined;
 const [draft,setDraft]=useState<CreatorScript>(()=>stored??blankMine());
 const [dirty,setDirty]=useState(!id),[editing,setEditing]=useState<string|null>(null);
 const [busy,setBusy]=useState<'polish'|'save'|null>(null),[error,setError]=useState(''),[listening,setListening]=useState(false);
 const loadedFor=useRef<string|undefined>(stored?.id);
 // 저장소가 늦게 읽혔으면 그때 한 번 채운다.
 useEffect(()=>{if(stored&&loadedFor.current!==stored.id){loadedFor.current=stored.id;setDraft(stored);setDirty(false)}},[stored]);
 const timing=useMemo(()=>partTimings(draft.parts),[draft.parts]);
 const follow=draft.kind==='follow',hasText=draft.parts.some(p=>p.text.trim());
 const change=(patch:Partial<CreatorScript>)=>{setDraft(d=>({...d,...patch}));setDirty(true);setError('')};
 const setPart=(pid:string,text:string)=>change({parts:draft.parts.map(p=>p.id===pid?{...p,text:text.slice(0,LIMITS.part)}:p)});
 const removePart=(pid:string)=>{change({parts:draft.parts.filter(p=>p.id!==pid)});setEditing(null)};
 const addPart=()=>{const p={id:newId('p'),text:''};change({parts:[...draft.parts,p]});setEditing(p.id)};

 async function save(){
  if(busy)return;
  if(!hasText){setError('대본을 한 줄 이상 써 주세요.');return}
  setBusy('save');
  try{const s=await saveScript({...draft,title:draft.title.trim()||'제목 없는 대본',parts:draft.parts.filter(p=>p.text.trim()).map(p=>({...p,text:p.text.trim()}))});loadedFor.current=s.id;setDraft(s);setDirty(false);setEditing(null)}
  catch(e){setError(e instanceof Error?e.message:'저장하지 못했어요.')}
  finally{setBusy(null)}
 }
 async function polish(){
  if(busy)return;
  const notes=(draft.notes??'').trim();
  if(!notes){setError('하고 싶은 말을 먼저 대충 적어 주세요.');return}
  setBusy('polish');setError('');
  try{
   const r=await askScriptPolish(dayKey,{notes,title:draft.title.trim()||undefined,seconds:POLISH_SECONDS});
   if(!r){setError('AI 다듬기는 아직 준비 중이에요. 아래에서 직접 써 주세요.');if(!draft.parts.length)change({parts:threeParts()});return}
   change({parts:partsFromPolish(r.parts),title:draft.title.trim()||r.title});
  }catch(e){setError(e instanceof SpeakingLimitError||e instanceof Error?e.message:'AI가 다듬지 못했어요. 다시 해 주세요.')}
  finally{setBusy(null)}
 }
 function askPolish(){
  if(hasText)Alert.alert('다시 다듬을까요?','지금 대본은 AI가 새로 쓴 대본으로 바뀌어요.',[{text:'그만두기',style:'cancel'},{text:'다듬기',onPress:()=>void polish()}]);
  else void polish();
 }
 async function dictate(){
  const stt=require('../../lib/stt');
  if(listening){try{const t:string=await stt.stopLive();if(t)change({notes:[(draft.notes??'').trim(),t].filter(Boolean).join(' ').slice(0,LIMITS.notes)})}finally{setListening(false)}return}
  if(!stt.isLiveSttAvailable()){setError('이 빌드에서는 말로 적기를 쓸 수 없어요. 글로 적어 주세요.');return}
  try{await stt.startLive(()=>{},'ko-KR');setListening(true)}catch(e){setError(e instanceof Error?e.message:'말로 적기를 시작하지 못했어요.')}
 }
 useEffect(()=>()=>{if(listening)void require('../../lib/stt').stopLive().catch(()=>{})},[listening]);
 function remove(){
  if(!stored)return navigation.goBack();
  Alert.alert('이 대본을 지울까요?','찍은 영상은 사진 앱에 그대로 있어요.',[{text:'그만두기',style:'cancel'},{text:'지우기',style:'destructive',onPress:()=>{void deleteScript(stored.id).then(()=>navigation.goBack()).catch(()=>{})}}]);
 }
 function close(){
  if(dirty&&hasText)Alert.alert('저장하지 않고 닫을까요?','고친 내용이 사라져요.',[{text:'계속 쓰기',style:'cancel'},{text:'닫기',style:'destructive',onPress:()=>navigation.goBack()}]);
  else navigation.goBack();
 }

 if(id&&!stored&&ready)return <CreatorScreen nav={<NavBar title="대본" icon="close" label="닫기" onBack={()=>navigation.goBack()}/>}><Notice tone="error">이 대본을 찾지 못했어요. 지워졌을 수 있어요.</Notice></CreatorScreen>;
 const primary=dirty||!stored
  ?<Button label="저장" busy={busy==='save'} disabled={busy==='polish'} onPress={()=>void save()} style={{flex:1}}/>
  :<Button label="이 대본으로 찍기" icon="videocam" onPress={()=>navigation.navigate('CreatorRecord',{scriptId:stored.id})} style={{flex:1}}/>;
 return <CreatorScreen nav={<NavBar title={follow?'따라 할 대본':id?'내 대본 고치기':'내 대본 쓰기'} icon="close" label="닫기" onBack={close}
   right={stored?<Pressable accessibilityRole="button" accessibilityLabel="대본 지우기" onPress={remove} hitSlop={8}><Ionicons name="trash-outline" size={20} color={c.text2}/></Pressable>:undefined}/>}
  floating={<View style={{flexDirection:'row',gap:8}}>
   {follow?null:<Button kind="sec" label={draft.parts.length?'다시 다듬기':'AI 다듬기'} icon="sparkles-outline" busy={busy==='polish'} disabled={busy==='save'} onPress={askPolish} style={{flex:1}}/>}
   {primary}
  </View>}>
  <Label>제목</Label>
  <TextInput accessibilityLabel="제목" value={draft.title} onChangeText={t=>change({title:t.slice(0,LIMITS.title)})} placeholder="예: 퇴근 후 1시간 코딩" placeholderTextColor={c.text3}
   style={[type.text,{color:c.text,height:52,paddingHorizontal:12,borderRadius:radius.field,backgroundColor:c.surface,borderWidth:1,borderColor:c.line,marginBottom:14}]}/>
  {follow?<View style={{gap:8}}><KindBadge kind="follow"/><Text style={[type.caption,{color:c.text2}]}>원본 영상을 따라 읽는 연습용이에요. 틀린 줄은 눌러서 고칠 수 있어요.</Text></View>:<>
   <Label>하고 싶은 말 (대충 적어도 돼요)</Label>
   <View style={{borderRadius:radius.field,backgroundColor:c.surface,borderWidth:1,borderColor:c.line,padding:12,gap:8}}>
    <TextInput accessibilityLabel="하고 싶은 말" multiline value={draft.notes??''} onChangeText={t=>change({notes:t.slice(0,LIMITS.notes)})} placeholder="예: 퇴근하고 1시간 코딩 30일째. 피곤한데 타이머로 버팀." placeholderTextColor={c.text3}
     style={[type.text,{color:c.text,minHeight:84,textAlignVertical:'top'}]}/>
    <Pressable accessibilityRole="button" accessibilityLabel={listening?'말로 적기 끝내기':'말로 적기'} onPress={()=>void dictate()} style={{alignSelf:'flex-end',flexDirection:'row',alignItems:'center',gap:4,height:32,paddingHorizontal:10,borderRadius:999,backgroundColor:c.pressed}}>
     <Ionicons name={listening?'stop-circle-outline':'mic-outline'} size={16} color={listening?PINK:c.text2}/><Text style={[type.caption,{color:listening?PINK:c.text2}]}>{listening?'듣는 중 · 눌러서 끝내기':'말로 적기'}</Text>
    </Pressable>
   </View>
  </>}
  {error?<View style={{marginTop:12}}><Notice tone="error">{error}</Notice></View>:null}
  <SectionTitle title={follow?'대본':draft.parts.length?'AI가 다듬은 대본':'대본'} detail={timing.total?`약 ${timing.total}초`:undefined}/>
  {draft.parts.length?<>
   {timing.total?<Notice tone={timing.fits?'ok':'warn'}>{timing.fits?'쇼츠 60초 안에 들어가요.':`60초를 ${timing.total-SHORTS_MAX_SECONDS}초 넘어요. 조금 줄여 주세요.`}</Notice>:null}
   {draft.parts.map((p,i)=>{
    const secs=timing.parts[i]?.seconds??0,open=editing===p.id;
    return <View key={p.id} style={{paddingVertical:12,borderBottomWidth:1,borderBottomColor:c.line,gap:6}}>
     <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center'}}>
      <Text style={[type.caption,{color:c.text,fontWeight:'700'}]}>{p.at!==undefined?clock(p.at):p.label?partLabel(p):`${i+1}번째 줄`}</Text>
      <Text style={[type.caption,{color:c.text2}]}>{secs?`약 ${secs}초`:''}</Text>
     </View>
     {open?<TextInput accessibilityLabel={`${i+1}번째 줄 고치기`} autoFocus multiline value={p.text} onChangeText={t=>setPart(p.id,t)}
       style={[type.text,{color:c.text,minHeight:60,padding:10,borderRadius:radius.field,backgroundColor:c.surface,borderWidth:1,borderColor:PINK,textAlignVertical:'top'}]}/>
      :<Pressable accessibilityRole="button" accessibilityLabel={`${i+1}번째 줄 고치기`} onPress={()=>setEditing(p.id)}><Text style={[type.text,{color:p.text?c.text:c.text3}]}>{p.text||'눌러서 쓰기'}</Text></Pressable>}
     <View style={{flexDirection:'row',justifyContent:'flex-end',gap:4}}>
      {open?<>
       <Button kind="txt" small label="이 줄 지우기" icon="trash-outline" onPress={()=>removePart(p.id)}/>
       <Button kind="txt" small label="완료" icon="checkmark" onPress={()=>setEditing(null)}/>
      </>:<Button kind="txt" small label="고치기" icon="pencil-outline" onPress={()=>setEditing(p.id)}/>}
     </View>
    </View>;
   })}
   <Button kind="txt" small label="줄 추가" icon="add" onPress={addPart} style={{alignSelf:'flex-start',marginTop:4}}/>
  </>:<View style={{gap:10,paddingVertical:8}}>
   <Text style={[type.text,{color:c.text2}]}>위에 대충 적고 'AI 다듬기'를 누르면 훅·본론·마무리로 나눠 드려요. 직접 써도 돼요.</Text>
   <Button kind="sec" small label="직접 쓰기" icon="create-outline" onPress={()=>{change({parts:threeParts()})}} style={{alignSelf:'flex-start'}}/>
  </View>}
 </CreatorScreen>;
}
