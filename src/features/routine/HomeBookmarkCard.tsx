import React,{useEffect,useState} from 'react';
import {Pressable,Text,View,useWindowDimensions} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {DEFAULT_HOME_BOOKMARKS,HOME_BOOKMARK_OPTIONS,HomeBookmarkId,HomeBookmarkTab,loadHomeBookmarks,saveHomeBookmarks} from '../../lib/homeBookmarks';
import {useAnimalCharacter} from '../../lib/animalPreference';
import {getDay,studyProgress} from '../../lib/routineModel';
import {space,radii,type} from '../../theme/tokens';
import {HomeNowCard} from './HomeNowCard';
import {HomeBookmarkPicker} from './HomeBookmarkPicker';
import {HomeBookmarkFriend} from './HomeBookmarkFriend';
import {HomeBookmarkPresentation} from './HomeBookmarkPresentation';
import {MascotVisible} from './mascotVisibility';
import {Icon,Action,Notice} from './ui';
import {usePriorityVisuals} from './PriorityUI';
import {useRoutine} from './RoutineProvider';

export function HomeBookmarkCard({fallback}:{fallback?:{label:string;onPress:()=>void}}){
 const p=usePriorityVisuals(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{data,dayKey,ready}=useRoutine(),character=useAnimalCharacter(),{fontScale,width}=useWindowDimensions();
 const [bookmarks,setBookmarks]=useState<HomeBookmarkId[]>([...DEFAULT_HOME_BOOKMARKS]),[selected,setSelected]=useState<HomeBookmarkTab>('recommend'),[picker,setPicker]=useState(false),[loaded,setLoaded]=useState(false),[loadError,setLoadError]=useState(false),[loadAttempt,setLoadAttempt]=useState(0);
 useEffect(()=>{let live=true;setLoaded(false);setLoadError(false);void loadHomeBookmarks().then(value=>{if(live){setBookmarks(value);setLoaded(true)}},()=>{if(live)setLoadError(true)});return()=>{live=false}},[loadAttempt]);
 const item=HOME_BOOKMARK_OPTIONS.find(option=>option.id===selected),words=studyProgress(getDay(data,dayKey));
 const open=()=>{if(!item)return;if(item.id==='words')nav.navigate('Main',{screen:'Study'});else if(item.id==='morning'||item.id==='evening')nav.navigate('GuidedRoutine',{slot:item.id});else nav.navigate(item.screen as 'LongRadio')};
 // Separate flex columns reserve the entire rail width: tabs never overlay text or the CTA.
 const rail=fontScale>1.3?84:66;
 return <><View testID="home-bookmark-card" style={{flexDirection:'row',alignItems:'flex-start',gap:4}}>
  <View style={{flex:1,minWidth:0,backgroundColor:p.paper,borderRadius:radii.stage,overflow:'hidden'}}>
   <View style={{display:selected==='recommend'?'flex':'none'}} accessibilityElementsHidden={selected!=='recommend'} importantForAccessibility={selected==='recommend'?'auto':'no-hide-descendants'}>
    <HomeBookmarkPresentation.Provider value={{compact:true,active:selected==='recommend'}}><MascotVisible.Provider value={selected==='recommend'&&!picker}><HomeNowCard fallback={fallback}/></MascotVisible.Provider></HomeBookmarkPresentation.Provider>
   </View>
   {item?<View testID={'home-bookmark-content-'+item.id} style={{padding:space.md,gap:space.md}}>
    <MascotVisible.Provider value={!picker}><HomeBookmarkPresentation.Provider value={{compact:true,active:true}}><HomeBookmarkFriend character={character} action="A01" maxSize={Math.min(260,width-rail-48)} interactive={false} topCrop={0}/></HomeBookmarkPresentation.Provider></MascotVisible.Provider>
    <Text style={[type.caption,{color:p.brandInk,fontWeight:'700'}]}>{item.label}</Text>
    <Text accessibilityRole="header" style={[type.title,{color:p.ink}]}>{item.title}</Text>
    <Text style={[type.body,{color:p.muted}]}>{item.id==='words'&&words.total?`오늘 ${words.done}/${words.total}장 학습했어요.`:item.detail}</Text>
    <Action label={item.button} disabled={!ready} onPress={open}/>
   </View>:null}
  </View>
  <View accessibilityRole="tablist" accessibilityLabel="홈 콘텐츠" style={{width:rail,gap:4,paddingTop:space.sm}}>
   {([{id:'recommend' as const,label:'추천',icon:'sparkles-outline' as const},...bookmarks.map(id=>HOME_BOOKMARK_OPTIONS.find(option=>option.id===id)!) ]).map(tab=><Pressable key={tab.id} testID={'home-bookmark-'+tab.id} accessibilityRole="tab" accessibilityLabel={tab.label} accessibilityState={{selected:selected===tab.id}} onPress={()=>setSelected(tab.id)} style={({pressed})=>({minHeight:64,paddingVertical:space.sm,paddingHorizontal:4,gap:4,alignItems:'center',justifyContent:'center',borderTopRightRadius:16,borderBottomRightRadius:16,backgroundColor:selected===tab.id?p.brandSoft:pressed?p.line:p.mutedSurface,borderLeftWidth:selected===tab.id?3:0,borderLeftColor:p.brandInk})}><Icon name={tab.icon} size={22} color={selected===tab.id?p.brandInk:p.muted}/><Text style={[type.caption,{color:selected===tab.id?p.brandInk:p.muted,fontWeight:'700',textAlign:'center'}]}>{tab.label}</Text></Pressable>)}
   <Pressable testID="home-bookmark-settings" accessibilityRole="button" accessibilityLabel="홈 책갈피 설정" accessibilityState={{disabled:!loaded}} disabled={!loaded} onPress={()=>setPicker(true)} style={{minHeight:48,alignItems:'center',justifyContent:'center',gap:2}}><Icon name="settings-outline" color={p.muted} size={24}/><Text style={[type.caption,{color:p.muted,textAlign:'center'}]}>설정</Text></Pressable>
  </View>
  {picker?<HomeBookmarkPicker initial={bookmarks} onCancel={()=>setPicker(false)} onSave={async ids=>{const saved=await saveHomeBookmarks(ids);setBookmarks(saved);if(selected!=='recommend'&&!saved.includes(selected))setSelected('recommend');setPicker(false)}}/>:null}
 </View>{loadError?<Notice tone="warning" actionLabel="책갈피 다시 확인" onAction={()=>setLoadAttempt(value=>value+1)}>저장된 책갈피를 확인하지 못했어요. 다시 확인하기 전에는 설정을 바꿀 수 없어요.</Notice>:null}</>;
}
