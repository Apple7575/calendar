import {useAnimalCharacter} from '../../lib/animalPreference';
import {AnimalCharacterPicker} from './AnimalCharacterPicker';
import {AnimalSharedScene} from './AnimalSharedScene';
import {animalCharacters} from './animalAssets';
import React from 'react';
import {Pressable,Text,View,useWindowDimensions} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {friendTraceDate,friendTraces,FriendTraceDay} from '../../lib/friendTraces';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy,Icon,Link,Mascot,Page,u} from './ui';
import {SettingsButton,useScene} from './experience';
import {useReducedMotion} from './motion';

function TraceDay({day,onOpen}:{day:FriendTraceDay;onOpen:(key:string)=>void}){
 const {colors:c}=useTheme(),done=day.titles.length>0;
 const mark=<><Text style={{fontSize:12,fontWeight:day.isToday?'800':'500',color:day.isToday?c.text:c.textMuted}}>{day.label}</Text><View style={{width:34,height:34,borderRadius:17,alignItems:'center',justifyContent:'center',backgroundColor:done?c.primarySoft:'transparent',borderWidth:1,borderColor:done?c.primary:c.border}}>{done?<Icon name="paw" size={17} color={c.primary}/>:null}</View></>;
 const box={flex:1,minHeight:64,alignItems:'center' as const,justifyContent:'center' as const,gap:5};
 return done
  ?<Pressable testID={'friend-trace-'+day.key} accessibilityRole="button" accessibilityLabel={`${friendTraceDate(day.key)} 실천 기록 보기: ${day.titles.join(', ')}`} onPress={()=>onOpen(day.key)} style={box}>{mark}</Pressable>
  :<View accessible accessibilityLabel={`${friendTraceDate(day.key)} 실천 기록 없음`} style={box}>{mark}</View>;
}

export function BoriHomeScreen(){
 const companion=useAnimalCharacter(),reduced=useReducedMotion();
 const {width,height}=useWindowDimensions(),characterSize=Math.min(320,width-40,Math.max(200,height*.34));
 const {data,dayKey,now}=useRoutine(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>();
 const night=now.getHours()>=18||now.getHours()<4,p=useScene(night?'evening':'morning');
 const traces=friendTraces(data,dayKey),name=animalCharacters.find(item=>item.id===companion)?.name;
 const goToday=()=>nav.navigate('Main',{screen:'Today'});
 return <Page title="친구들" right={<SettingsButton/>}>
  <Copy size={16} weight="600">{'함께 공부할 친구를 고르고,\n함께 쌓은 실천의 흔적을 확인해요.'}</Copy>
  <AnimalCharacterPicker title="함께 공부할 친구 고르기"/>
  <View style={{borderRadius:34,backgroundColor:p.sky,padding:14,overflow:'hidden',gap:4}}>
   <AnimalSharedScene tone="garden"/>
   <View pointerEvents="none" style={{position:'absolute',width:440,height:180,borderRadius:220,left:-30,bottom:-90,backgroundColor:p.ground}}/>
   <View style={{gap:2,backgroundColor:p.bubble,borderRadius:18,paddingHorizontal:14,paddingVertical:10}}>
    <Text style={{color:p.ink,fontSize:18,fontWeight:'800'}}>지금 함께하는 친구, {name}</Text>
    <View testID="friend-touch-hint" style={{flexDirection:'row',alignItems:'center',gap:6}}>{reduced?null:<Icon name="hand-left-outline" size={16} color={p.ink}/>}<Text style={{color:p.ink,fontSize:14,fontWeight:'600'}}>{reduced?'모션 줄이기 중이라 대표 모습으로 보여요':'친구를 눌러 반응을 확인해 보세요'}</Text></View>
   </View>
   <View testID="friend-garden-stage" style={{alignItems:'center',justifyContent:'center',height:characterSize*.74,overflow:'hidden'}}><Mascot character={companion} size={characterSize} mood={night?'sleepy':data.bookTimer?.phase==='focus'?'focus':'cheer'}/></View>
  </View>
  <Copy size={21} weight="800">함께 쌓은 흔적</Copy>
  {traces.state==='none'
   ?<CardView><Copy size={18} weight="800">아직 함께 쌓은 흔적이 없어요</Copy><Copy muted>오늘 탭에서 작은 실천 하나를 마치면 이곳에 첫 발자국이 남아요.</Copy><Action secondary compact label="오늘 할 일 보러 가기" onPress={goToday}/></CardView>
   :<CardView>
     <View style={u.between}><Copy muted size={13}>함께 실천한 날</Copy><Copy size={24} weight="800">{traces.totalDays}일</Copy></View>
     <View testID="friend-trace-week" style={{flexDirection:'row'}}>{traces.recent.map(day=><TraceDay key={day.key} day={day} onOpen={date=>nav.navigate('DayDetail',{date})}/>)}</View>
     {traces.latest?<Copy muted size={13}>{traces.latest.isToday?'오늘':friendTraceDate(traces.latest.key)}의 흔적: {traces.latest.titles.join(' · ')}</Copy>:<><Copy muted size={13}>최근 7일에는 쉬어 갔어요. 그동안의 흔적은 그대로 남아 있어요.</Copy><Action secondary compact label="오늘 할 일 보러 가기" onPress={goToday}/></>}
    </CardView>}
  {traces.state==='none'?null:<Link label="자세한 기록은 기록 탭에서 보기" onPress={()=>nav.navigate('Main',{screen:'Records',params:{section:'stats'}})}/>}
 </Page>;
}
