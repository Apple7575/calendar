import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Switch,View} from 'react-native';
import {useTheme} from '../../theme/ThemeContext';
import {signInWithGoogle} from '../../lib/auth';
import {GoogleNotLinkedError} from '../../lib/googleTokens';
import {fetchSubscriptions,loadChannels,saveChannel,loadInterests,saveInterests,VIDEO_CATEGORIES} from '../../lib/videos/videoApi';
import type {SubscriptionChannel,Interests} from '../../lib/videos/videoApi';
import {Action,Choice,CardView,Copy,Field,Link,LoadingState,Notice} from '../routine/ui';

type Saved=SubscriptionChannel&{enabled:boolean};
const EMPTY:Interests={categories:[],likes:'',formats:'',excludes:'',extra:''};
const needsLink=(e:unknown)=>e instanceof GoogleNotLinkedError||(e instanceof Error&&/\b403\b/.test(e.message));
const asChannel=(c:SubscriptionChannel):SubscriptionChannel=>({channelId:c.channelId,title:c.title,thumb:c.thumb});

/** '설정' 탭: 유튜브 연결, 모을 채널, 고정 관심사. */
export function VideoSettingsTab(){
 const {colors:c}=useTheme();
 const [loading,setLoading]=useState(true),[channels,setChannels]=useState<Saved[]>([]),[subs,setSubs]=useState<SubscriptionChannel[]>([]);
 const [linkNeeded,setLinkNeeded]=useState(false),[subsError,setSubsError]=useState(''),[open,setOpen]=useState(false),[added,setAdded]=useState(false),[error,setError]=useState('');
 const [interests,setInterests]=useState<Interests>(EMPTY),[saving,setSaving]=useState(false),[savedMsg,setSavedMsg]=useState(false);
 // 추가 중인 채널: 빠르게 두 번 눌러도 한 번만 저장한다(상태보다 먼저 ref로 막는다).
 const [adding,setAdding]=useState<string[]>([]),addingRef=useRef(new Set<string>()),channelsRef=useRef(channels);channelsRef.current=channels;

 const loadSubs=useCallback(async()=>{
  setLinkNeeded(false);setSubsError('');
  try{setSubs(await fetchSubscriptions());}
  catch(e){setSubs([]);if(needsLink(e))setLinkNeeded(true);else setSubsError(e instanceof Error?e.message:'구독 목록을 불러오지 못했어요.');}
 },[]);
 useEffect(()=>{
  let alive=true;
  (async()=>{
   try{
    const [ch,it]=await Promise.all([loadChannels(),loadInterests()]);
    if(!alive)return;
    setChannels(ch);setInterests(it);
   }catch(e){if(alive)setError(e instanceof Error?e.message:'설정을 불러오지 못했어요.');}
   await loadSubs();
   if(alive)setLoading(false);
  })();
  return()=>{alive=false;};
 },[loadSubs]);

 const relogin=async()=>{
  try{const r=await signInWithGoogle({selectAccount:true});if(!r.canceled)await loadSubs();}
  catch(e){setError(e instanceof Error?e.message:'구글 계정을 연결하지 못했어요.');}
 };
 const toggle=async(ch:Saved,enabled:boolean)=>{
  setChannels(list=>list.map(x=>x.channelId===ch.channelId?{...x,enabled}:x));
  try{await saveChannel(asChannel(ch),enabled);}
  catch(e){setChannels(list=>list.map(x=>x.channelId===ch.channelId?{...x,enabled:!enabled}:x));setError(e instanceof Error?e.message:'채널을 바꾸지 못했어요.');}
 };
 const add=async(ch:SubscriptionChannel)=>{
  const id=ch.channelId;
  if(addingRef.current.has(id)||channelsRef.current.some(x=>x.channelId===id))return;
  addingRef.current.add(id);setAdding(a=>[...a,id]);
  try{
   await saveChannel(ch,true);
   setChannels(list=>list.some(x=>x.channelId===id)?list:[...list,{...ch,enabled:true}]);setAdded(true);
  }
  catch(e){setError(e instanceof Error?e.message:'채널을 추가하지 못했어요.');}
  finally{addingRef.current.delete(id);setAdding(a=>a.filter(x=>x!==id));}
 };
 const patch=(p:Partial<Interests>)=>{setSavedMsg(false);setInterests(i=>({...i,...p}));};
 const toggleCategory=(cat:string)=>patch({categories:interests.categories.includes(cat)?interests.categories.filter(x=>x!==cat):[...interests.categories,cat]});
 const save=async()=>{
  setSaving(true);setError('');
  try{await saveInterests(interests);setSavedMsg(true);}
  catch(e){setError(e instanceof Error?e.message:'관심사를 저장하지 못했어요.');}
  finally{setSaving(false);}
 };

 if(loading)return <LoadingState label="설정을 불러오는 중이에요"/>;
 const known=new Set(channels.map(x=>x.channelId));
 const fresh=subs.filter(s=>!known.has(s.channelId));
 const fields:{key:'likes'|'formats'|'excludes'|'extra';label:string}[]=[{key:'likes',label:'좋아하는 주제'},{key:'formats',label:'선호 형식'},{key:'excludes',label:'빼고 싶은 것'},{key:'extra',label:'기타 조건'}];
 return <View style={{gap:12}}>
  {error?<Notice tone="error">{error}</Notice>:null}
  {linkNeeded?<Notice tone="warning" actionLabel="다시 로그인" onAction={()=>void relogin()}>유튜브 연결이 필요해요 — 설정 &gt; 계정에서 Google로 다시 로그인해 주세요</Notice>:null}
  {subsError?<Notice tone="warning" actionLabel="다시 불러오기" onAction={()=>void loadSubs()}>{subsError}</Notice>:null}
  <CardView>
   <Copy variant="label">모을 채널</Copy>
   {channels.length===0?<Copy muted>아직 고른 채널이 없어요.</Copy>:null}
   {channels.map(ch=><View key={ch.channelId} style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:44}}>
    <View style={{flex:1}}><Copy numberOfLines={1}>{ch.title}</Copy></View>
    <Switch accessibilityLabel={`${ch.title} 켜기`} value={ch.enabled} onValueChange={v=>void toggle(ch,v)} trackColor={{true:c.primary,false:c.border}}/>
   </View>)}
   {added?<Notice tone="info">추가한 뒤 올라온 영상부터 모아요</Notice>:null}
   {fresh.length>0?<Link label={`새 구독 채널 ${fresh.length}개`} onPress={()=>setOpen(o=>!o)}/>:null}
   {open?fresh.map(s=><View key={s.channelId} style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:44}}>
    <View style={{flex:1}}><Copy numberOfLines={1}>{s.title}</Copy></View>
    <Action compact secondary label="추가" accessibilityLabel={`${s.title} 추가`} disabled={adding.includes(s.channelId)} onPress={()=>void add(s)}/>
   </View>):null}
  </CardView>
  <CardView>
   <Copy variant="label">관심사</Copy>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>
    {VIDEO_CATEGORIES.map(cat=><Choice key={cat} label={cat} selected={interests.categories.includes(cat)} onPress={()=>toggleCategory(cat)}/>)}
   </View>
   {fields.map(f=><Field key={f.key} label={f.label} value={interests[f.key]} onChangeText={t=>patch({[f.key]:t})} multiline/>)}
   <Copy muted variant="caption">AI는 여기 적은 관심사만 기준으로 써요. 시청 기록으로 바꾸지 않아요.</Copy>
   <Action label="저장" loading={saving} disabled={saving} onPress={()=>void save()}/>
   {savedMsg?<Notice tone="success">저장했어요</Notice>:null}
  </CardView>
 </View>;
}
