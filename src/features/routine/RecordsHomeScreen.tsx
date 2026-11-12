import {FeatureBoundary} from './FeatureBoundary';
import {AlbumRecordsCard} from './FriendAlbumScreen';
import React,{useCallback,useMemo,useRef,useState} from 'react';
import {Image,Pressable,ScrollView,Text,View} from 'react-native';
import {useFocusEffect,useIsFocused,useNavigation,useRoute} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {todayKey} from '../../lib/dateUtils';
import {DiarySummary,listDiarySummaries} from '../../lib/diary';
import {useRoutine} from './RoutineProvider';
import {radii,space} from '../../theme/tokens';
import {Action,CardView,Copy,Link,Notice,Page,u} from './ui';
import {useShowcase} from '../../lib/showcase';
import {SettingsButton} from './experience';
import {buildRecordsIndex,type RecordsIndex} from '../../lib/recordsReadModel';
import {useTheme} from '../../theme/ThemeContext';
import {RecordsPeriodPanel,type RecordsPeriod} from './RecordsPeriodPanel';
import {RecordsActivityPanel,RECORDS_ACTIVITIES,recordsActivityColors,type RecordsActivity} from './RecordsActivityPanel';

/** reload가 바뀌면(당겨서 새로고침) 목록을 그대로 둔 채 다시 받고, 끝나면 onSettled를 부른다. */
function DiaryShelf({reload=0,onSettled}:{reload?:number;onSettled?:()=>void}){
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),[rows,setRows]=useState<DiarySummary[]>([]),[loading,setLoading]=useState(true),[error,setError]=useState(''),[attempt,setAttempt]=useState(0),[more,setMore]=useState(false),[moreBusy,setMoreBusy]=useState(false),generation=useRef(0),lastReload=useRef(reload);
 useFocusEffect(useCallback(()=>{const current=++generation.current,quiet=reload!==lastReload.current;lastReload.current=reload;if(!quiet)setLoading(true);setMoreBusy(false);listDiarySummaries().then(result=>{if(current===generation.current){setRows(result);setMore(result.length===24);setError('')}}).catch(()=>{if(current===generation.current)setError('일기를 불러오지 못했어요. 계정 연결 후 다시 시도해 주세요.')}).finally(()=>{if(current===generation.current){setLoading(false);onSettled?.()}});return()=>{generation.current++};},[attempt,reload]));
 const loadMore=async()=>{if(moreBusy||!rows.length)return;const current=generation.current;setMoreBusy(true);try{const result=await listDiarySummaries(24,rows[rows.length-1].date);if(current===generation.current){setRows(previous=>[...previous,...result.filter(row=>!previous.some(old=>old.id===row.id))]);setMore(result.length===24);setError('')}}catch{if(current===generation.current)setError('이전 일기를 불러오지 못했어요. 다시 시도해 주세요.')}finally{if(current===generation.current)setMoreBusy(false)}};
 return <View style={{gap:16}}><Action label="오늘 일기 남기기" onPress={()=>nav.navigate('DiaryEdit',{date:todayKey()})}/>{error?<CardView><Copy muted>{error}</Copy><Link label="다시 불러오기" onPress={()=>setAttempt(n=>n+1)}/><Link label="계정 연결 확인" onPress={()=>nav.navigate('SettingsHub')}/></CardView>:null}{loading?<Copy muted>일기를 펼치고 있어요…</Copy>:!rows.length&&!error?<CardView><Copy size={20} weight="800">오늘은 어떤 순간이 남았나요?</Copy><Copy muted>한 줄, 한 장의 사진부터 친구들과 함께 모아요.</Copy></CardView>:null}{rows.map(row=><Pressable key={row.id} accessibilityRole="button" accessibilityLabel={`${row.date} 일기`} onPress={()=>nav.navigate('DiaryDetail',{date:row.date})}><CardView style={{flexDirection:'row',alignItems:'center',gap:space.sm,padding:space.sm}}>{row.photoUrl?<Image source={{uri:row.photoUrl}} style={{width:72,height:72,borderRadius:radii.chip}} resizeMode="cover"/>:null}<View style={{flex:1,minWidth:0,gap:space.xxs}}><View style={u.between}><Copy variant="caption" muted>{row.date}</Copy><Copy variant="caption">{row.mood??''}</Copy></View><Copy variant="label" numberOfLines={1}>{row.highlight||'나의 하루 한 페이지'}</Copy><Copy variant="caption" muted numberOfLines={2}>{row.content.slice(0,140)||'사진과 마음을 남긴 날'}</Copy></View></CardView></Pressable>)}{more?<Action secondary label={moreBusy?'불러오는 중…':'더 오래된 일기 보기'} disabled={moreBusy||loading} onPress={()=>void loadMore()}/>:null}</View>;
}
type Section='calendar'|'diary'|'stats';
type DiaryTab='list'|'photos'|'albums';
const EMPTY_INDEX:RecordsIndex={days:new Map(),invalidDateCount:0};
function RecordTabs<T extends string>({label,value,items,onChange,large=false}:{label:string;value:T;items:{id:T;label:string;color?:string}[];onChange:(id:T)=>void;large?:boolean}){
 const {colors:c}=useTheme();
 return <View accessibilityLabel={label} style={{flexDirection:'row',flexWrap:'wrap',gap:large?8:5,borderBottomWidth:large?1:0,borderBottomColor:c.border,backgroundColor:large?'transparent':c.inputBg,borderRadius:large?0:14,padding:large?0:4}}>{items.map(item=>{
  const selected=value===item.id;
  return <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{selected}} aria-selected={selected} onPress={()=>onChange(item.id)} style={{flex:1,minWidth:large?0:58,minHeight:large?52:44,alignItems:'center',justifyContent:'center',paddingHorizontal:large?2:7,paddingVertical:8,borderRadius:large?0:10,borderBottomWidth:large&&selected?3:0,borderBottomColor:c.primary,backgroundColor:!large&&selected?c.primarySoft:'transparent',gap:3}}>
   <View style={{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,flexWrap:'wrap'}}>{item.color?<View importantForAccessibility="no" accessibilityElementsHidden style={{width:6,height:6,borderRadius:3,backgroundColor:item.color}}/>:null}<Text style={{fontSize:large?19:13,fontWeight:selected?'800':'600',color:selected?c.text:c.textMuted,textAlign:'center',flexShrink:1}}>{item.label}</Text></View>
  </Pressable>;
 })}</View>;
}
export function RecordsHomeScreen(){
 const route=useRoute(),focused=useIsFocused(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{data,ready}=useRoutine(),{colors:c,isDark}=useTheme();
 const params=route.params as {section?:Section}|undefined,[section,setSection]=useState<Section>(params?.section??'calendar');
 const [period,setPeriod]=useState<RecordsPeriod>(params?.section==='calendar'?'month':'year'),[activity,setActivity]=useState<RecordsActivity>('words'),[diaryTab,setDiaryTab]=useState<DiaryTab>('list');
 const [reload,setReload]=useState(0),[refreshing,setRefreshing]=useState(false),showcase=useShowcase(),scroller=useRef<ScrollView>(null);
 // Preserve explicit legacy links: calendar means the existing month calendar, stats opens its detail choices.
 React.useEffect(()=>{if(params?.section){setSection(params.section);if(params.section==='calendar')setPeriod('month');if(params.section==='diary')setDiaryTab('list')}},[route.params]);
 React.useEffect(()=>{scroller.current?.scrollTo({y:0,animated:false});setRefreshing(false)},[section,period,activity,diaryTab]);
 const needsIndex=focused&&ready&&(section==='stats'||section==='calendar'&&period!=='month');
 const index=useMemo(()=>needsIndex?buildRecordsIndex(data):null,[data,needsIndex]);
 const calendar=()=>{setSection('calendar');setPeriod('month')},album=()=>{setSection('diary');setDiaryTab('albums')},activityColors=recordsActivityColors(c.primary,isDark);
 return <Page title="우리의 기록" right={<SettingsButton/>} scrollRef={scroller} onRefresh={section==='diary'&&diaryTab==='list'?()=>{setRefreshing(true);setReload(n=>n+1)}:undefined} refreshing={refreshing}>
  <RecordTabs large label="기록 보기" value={section} onChange={setSection} items={[{id:'calendar',label:'기간별'},{id:'stats',label:'활동별'},{id:'diary',label:'일기'}]}/>
  {section==='calendar'?<RecordTabs label="기록 기간" value={period} onChange={setPeriod} items={[{id:'today',label:'오늘'},{id:'week',label:'주'},{id:'month',label:'월'},{id:'year',label:'년'},{id:'all',label:'전체'}]}/>:section==='stats'?<RecordTabs label="기록 활동" value={activity} onChange={setActivity} items={RECORDS_ACTIVITIES.map(item=>({...item,color:activityColors[item.id]}))}/>:<RecordTabs label="일기와 사진" value={diaryTab} onChange={setDiaryTab} items={[{id:'list',label:'목록'},{id:'photos',label:'사진'},{id:'albums',label:'앨범'}]}/>}
  {focused?(section==='calendar'?<RecordsPeriodPanel key={period} period={period} index={index} onCalendar={calendar} onAlbum={album}/>:section==='stats'?<RecordsActivityPanel key={activity} activity={activity} index={index??EMPTY_INDEX} onCalendar={calendar}/>:diaryTab==='list'?(showcase?<Notice>예시 기록 모드에서는 일기를 보여 주지 않아요. 일기는 서버에 있는 실제 기록이에요.</Notice>:<DiaryShelf reload={reload} onSettled={()=>setRefreshing(false)}/>):diaryTab==='photos'?<CardView><Copy variant="section">사진으로 남긴 순간</Copy><Copy muted>기존 사진첩에서 일기 사진과 순간을 모아 봐요.</Copy><Action label="사진첩 열기" onPress={()=>nav.navigate('Gallery')}/><Action secondary label="순간 찍기" onPress={()=>nav.navigate('Camera')}/></CardView>:<View style={{gap:space.sm}}><FeatureBoundary name="album-card" fallback={null}><AlbumRecordsCard/></FeatureBoundary><CardView><Copy variant="section">함께 쌓은 앨범</Copy><Action label="친구 앨범 열기" onPress={()=>nav.navigate('FriendAlbum')}/><Action secondary label="월 달력과 앨범 카드" onPress={calendar}/></CardView></View>):null}
 </Page>;
}
