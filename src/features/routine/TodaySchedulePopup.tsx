// #493XS (11/12): 오늘 일정이 있으면 홈에서 하루 한 번(계정·04시 기준 날짜마다) 창을 띄워 일정 하나씩 넘겨 보여 준다.
// 표시 전용이다. 일정·보상·기록·이동 규칙을 바꾸지 않는다. "오늘 봤음"만 기기 안 표시용 키에 남긴다.
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {FlatList,Platform,Text,View,useWindowDimensions,type NativeScrollEvent,type NativeSyntheticEvent} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type {CalendarEvent} from '../../lib/eventMerge';
import {shouldShowTodaySchedule,todayScheduleNote,todaySchedulePages,todayScheduleSeenKey,todayScheduleTime} from '../../lib/todaySchedule';
import {experienceOverlayVisible} from '../../lib/experienceFeedback';
import {useAnimalCharacter} from '../../lib/animalPreference';
import {useTheme} from '../../theme/ThemeContext';
import {colorRoles} from '../../theme/roles';
import {radii,space,type} from '../../theme/tokens';
import {ExperienceModal as Modal} from './ExperienceModal';
import {useNativeModalOccupancy} from './ExperienceNativeModal';
import {useExperienceBlock,useExperienceFeedback} from './ExperienceFeedbackContext';
import {useToastBlock} from './NudgeToast';
import {Action,Link,Mascot} from './ui';

/** 앱을 열 때 정산 축하 같은 다른 창이 먼저 자리를 잡을 수 있게 잠깐 기다린다. */
export const TODAY_SCHEDULE_DELAY_MS=900;

/** 오늘 탭이 부른다. 띄울지 정하고, 띄우는 순간 오늘 봤음을 적는다(닫지 못하고 앱이 꺼져도 같은 날 다시 막지 않게). */
export function useTodaySchedulePopup({events,dayKey,accountId,ready,focused}:{events:readonly CalendarEvent[];dayKey:string;accountId?:string;ready:boolean;focused:boolean}){
 const key=todayScheduleSeenKey(accountId,dayKey),[seen,setSeen]=useState<{key:string;value:boolean}>(),[open,setOpen]=useState(false);
 const native=useNativeModalOccupancy(),feedback=useExperienceFeedback(),pages=todaySchedulePages(events);
 useEffect(()=>{let live=true;setOpen(false);void AsyncStorage.getItem(key).then(value=>{if(live)setSeen({key,value:value==='1'})},()=>{if(live)setSeen({key,value:true})});return()=>{live=false}},[key]);
 const seenNow=seen?.key===key?seen.value:undefined,busy=native.busy||feedback.active;
 const wanted=!open&&shouldShowTodaySchedule({ready,focused,count:pages.length,seen:seenNow,busy});
 useEffect(()=>{
  if(!wanted)return;
  const timer=setTimeout(()=>{
   if(experienceOverlayVisible())return;
   setSeen({key,value:true});setOpen(true);
   AsyncStorage.setItem(key,'1').catch(()=>{});
  },TODAY_SCHEDULE_DELAY_MS);
  return()=>clearTimeout(timer);
 },[wanted,key]);
 useEffect(()=>{if(!focused)setOpen(false)},[focused]);
 const close=useCallback(()=>setOpen(false),[]);
 return {open:open&&pages.length>0,pages,close};
}

/** 일정 하나가 한 장. 옆으로 넘기고 아래 점이 몇 번째인지 알려 준다. 맨 위엔 홈 친구가 있다. */
export function TodaySchedulePopup({visible,events,onClose}:{visible:boolean;events:readonly CalendarEvent[];onClose:()=>void}){
 const theme=useTheme(),c=theme.colors,role=colorRoles(theme),{width}=useWindowDimensions(),character=useAnimalCharacter();
 const pages=todaySchedulePages(events),[page,setPage]=useState(0),list=useRef<FlatList<CalendarEvent>>(null);
 const cardWidth=Math.min(width-space.md*2,420),pageWidth=cardWidth-space.lg*2,last=page>=pages.length-1;
 useExperienceBlock(visible,'today-schedule');
 useToastBlock(visible,'today-schedule');
 useEffect(()=>{if(visible)setPage(0)},[visible]);
 const go=(next:number)=>{const at=Math.max(0,Math.min(pages.length-1,next));setPage(at);list.current?.scrollToOffset({offset:at*pageWidth,animated:Platform.OS!=='web'});};
 const settle=(event:NativeSyntheticEvent<NativeScrollEvent>)=>{const at=Math.round(event.nativeEvent.contentOffset.x/Math.max(1,pageWidth));if(at!==page&&at>=0&&at<pages.length)setPage(at);};
 if(!pages.length)return null;
 return <Modal supportedOrientations={['portrait','landscape']} visible={visible} transparent animationType={Platform.OS==='web'?'none':'fade'} onRequestClose={onClose}>
  <View style={{flex:1,justifyContent:'center',alignItems:'center',backgroundColor:'rgba(10,14,12,0.55)',padding:space.md}}>
   <View testID="today-schedule-popup" accessibilityViewIsModal style={{width:cardWidth,borderRadius:radii.stage,backgroundColor:c.card,paddingHorizontal:space.lg,paddingTop:space.sm,paddingBottom:space.lg,gap:space.sm,overflow:'hidden'}}>
    <View style={{flexDirection:'row',alignItems:'flex-end',gap:space.sm}}>
     <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{width:96,height:96,alignItems:'center',justifyContent:'flex-end'}}><Mascot character={character} size={96} action="A01" interactive={false}/></View>
     <View style={{flex:1,minWidth:0,paddingBottom:space.xs}}><Text accessibilityRole="header" style={[type.heading,{color:c.text}]}>{`오늘 일정 ${pages.length}개`}</Text><Text style={[type.caption,{color:c.textMuted}]}>{pages.length>1?'옆으로 넘겨 하나씩 보세요':'오늘 이 일정이 있어요'}</Text></View>
     <View style={{alignSelf:'flex-start'}}><Link label="닫기" onPress={onClose}/></View>
    </View>
    <FlatList ref={list} testID="today-schedule-pages" data={pages} keyExtractor={e=>e.id} horizontal pagingEnabled showsHorizontalScrollIndicator={false} snapToInterval={pageWidth} decelerationRate="fast" onMomentumScrollEnd={settle} onScroll={Platform.OS==='web'?settle:undefined} scrollEventThrottle={32}
     getItemLayout={(_,index)=>({length:pageWidth,offset:pageWidth*index,index})} style={{width:pageWidth,flexGrow:0}}
     renderItem={({item,index})=>{const note=todayScheduleNote(item),time=todayScheduleTime(item);return <View testID={'today-schedule-page-'+index} accessible accessibilityLabel={`${index+1}번째 일정, ${pages.length}개 중. ${time} ${item.title}${note?'. '+note:''}`} style={{width:pageWidth,minHeight:150,justifyContent:'center',gap:space.xs,paddingVertical:space.md,paddingHorizontal:space.md,borderRadius:radii.card,backgroundColor:role.primary.soft}}>
      <Text style={[type.caption,{color:c.textMuted,fontWeight:'700'}]}>{`${index+1} / ${pages.length}`}</Text>
      <Text style={[type.heading,{color:role.primary.ink,fontVariant:['tabular-nums']}]}>{time}</Text>
      <Text numberOfLines={3} style={[type.title,{color:c.text}]}>{item.title||'제목 없는 일정'}</Text>
      {note?<Text numberOfLines={2} style={[type.body,{color:c.textMuted}]}>{note}</Text>:null}
     </View>}}/>
    {pages.length>1?<View testID="today-schedule-dots" accessibilityLabel={`${pages.length}개 중 ${page+1}번째`} style={{flexDirection:'row',justifyContent:'center',gap:6,paddingVertical:space.xxs}}>{pages.map((e,i)=><View key={e.id} style={{width:i===page?18:7,height:7,borderRadius:4,backgroundColor:i===page?role.primary.ink:c.border}}/>)}</View>:null}
    {last?<Action label="확인했어요" onPress={onClose}/>:<Action label="다음 일정" icon="arrow-forward" onPress={()=>go(page+1)}/>}
   </View>
  </View>
 </Modal>;
}
