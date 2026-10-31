import React from 'react';
import {ImageBackground,Pressable,Text,View,useWindowDimensions} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {useDayData} from '../../hooks/useDayData';
import {useGoogleEvents} from '../../hooks/useGoogleEvents';
import {eventsOnDate,mergeEvents} from '../../lib/eventMerge';
import {formatTime,todayKey} from '../../lib/dateUtils';
import {getDay,morningSteps,studyProgress} from '../../lib/routineModel';
import {eveningSteps,isReturnDay} from '../../lib/dailyPlan';
import {isActivityComplete,routineActivities,routineStreak} from '../../lib/routineActivity';
import {timeWallet} from '../../lib/timeWallet';
import {useRoutine} from './RoutineProvider';
import {Action,Copy,Icon,Link,Page,u} from './ui';
import {SettingsButton} from './experience';
import {BoriActor} from './BoriActor';
import {worldImages} from './WorldStage';
import {RewardUseToggle} from './RewardUseToggle';
import {HabitOrderCard} from './HabitOrderCard';
import {FreeStudyCard} from './RewardSourcesCard';

export function DashboardScreen(){
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{colors:c}=useTheme();
 const {height}=useWindowDimensions(),pathHeight=height<780?400:444;
 const {data,ready,dayKey,native,now,error}=useRoutine(),day=getDay(data,dayKey),wallet=timeWallet(day,dayKey,native),streak=routineStreak(data,dayKey);
 const civil=todayKey(),schedule=useDayData(civil),google=useGoogleEvents(civil.slice(0,7)),events=eventsOnDate(mergeEvents(schedule.localEvents,google.events),civil),night=now.getHours()>=18||now.getHours()<4;
 const activities=routineActivities(data,dayKey),morning=day.paid.morning>0,study=studyProgress(day),evening=activities.find(a=>a.id==='evening')!;
 const suggested=night&&!isActivityComplete(evening)?'evening':!morning?'morning':!study.full&&study.total>0?'words':'evening';
 const open=(id:string)=>id==='morning'||id==='evening'?nav.navigate('GuidedRoutine',{slot:id}):id==='words'?nav.navigate('Main',{screen:'Study'}):nav.navigate('RoutineWorkout');
 const next=(night?eveningSteps(data,dayKey):morningSteps(data,dayKey)).find((_,i)=>!(night?day.evening:day.morning)?.[i]);
 const greeting=isReturnDay(data,dayKey)?'다시 만나 반가워!':night?'오늘도 수고했어!':'좋은 아침!';
 const nodes=[{id:'morning',title:'아침 루틴',icon:'sunny' as const,progress:`${day.morning.filter(Boolean).length}/${morningSteps(data,dayKey).length}`,reward:'+10분 · 작게 +5분',color:'#4DB421',left:'7%',top:18},
 {id:'words',title:'단어 학습',icon:'book' as const,progress:`${study.done}/${study.total}장`,reward:'+20분 · 작게 +5분',color:'#009FF2',left:'56%',top:120},
 {id:'gym',title:'운동',icon:'barbell' as const,progress:activities.find(a=>a.id==='gym')?.status==='none'?'자유롭게':'직접 완료 체크',reward:'헬스 +30 · 집 +10분',color:'#F3AD1B',left:'9%',top:237},
 {id:'evening',title:'저녁 루틴',icon:'moon' as const,progress:`${day.evening?.filter(Boolean).length??0}/${eveningSteps(data,dayKey).length} · 21:00`,reward:'하루 마무리',color:'#7A67DA',left:'54%',top:340}];
 return <Page title="오늘" right={<SettingsButton/>}>
  <View style={u.between}><Pressable testID="time-wallet-summary" accessibilityRole="button" accessibilityLabel="사용 시간 상세" onPress={()=>nav.navigate('TimeWallet')} style={{paddingHorizontal:12,paddingVertical:9,borderRadius:20,backgroundColor:c.primarySoft,flexDirection:'row',gap:6,alignItems:'center'}}><Icon name={wallet.available?'time':'lock-closed'} size={17} color={c.primary}/><Copy size={13} weight="800">{wallet.available?`사용 가능 ${wallet.available}분`:`적립 ${wallet.localEarned}분`}</Copy></Pressable><RewardUseToggle compact/></View>
  <View><View style={u.between}><Copy size={28} weight="800">{greeting}</Copy><Pressable accessibilityRole="button" accessibilityLabel="루틴 스트릭 기록" onPress={()=>nav.navigate('RoutineHistory')}><Copy size={11} weight="800">🔥 {streak.current}일</Copy></Pressable></View><Copy muted size={14}>{next&&!morning?`${next.title}부터 시작해 볼까?`:'오늘 할 일을 골라 시작해요.'}</Copy></View>
  <ImageBackground imageStyle={{width:'100%',height:'100%'}} testID="today-practice-path" source={worldImages.garden} resizeMode="cover" style={{height:pathHeight,borderRadius:22,overflow:'hidden'}}>
   <View style={{position:'absolute',left:'43%',top:-45}}><BoriActor size={165} scene={isReturnDay(data,dayKey)?'B10':night?'B05':morning?'B17':'B03'}/></View>
   {nodes.map((node,index)=>{const activity=activities.find(a=>a.id===node.id)!,done=isActivityComplete(activity),active=suggested===node.id;return <View key={node.id} style={{position:'absolute',left:node.left as `${number}%`,top:pathHeight*[.02,.23,.45,.66][index],width:height<780?'32%':'36%',maxWidth:139,alignItems:'center'}}><Pressable accessibilityRole="button" accessibilityLabel={`${node.title}${done?' 완료 기록':' 시작·이어하기'}`} disabled={!ready} onPress={()=>open(node.id)} style={({pressed})=>({width:'100%',aspectRatio:1,borderRadius:100,alignItems:'center',justifyContent:'center',gap:3,backgroundColor:active?node.color:'#FFFDF4',borderWidth:3,borderBottomWidth:pressed?3:7,borderColor:active?node.id==='words'?'#0479B9':'#31741E':'#D6C59B',transform:[{translateY:pressed?4:0}],shadowColor:'#4E6927',shadowOpacity:.12,shadowOffset:{width:0,height:4},shadowRadius:4})}><Icon name={done?'checkmark-circle':node.icon} size={30} color={active?'#FFFFFF':node.color}/><Text style={{color:active?'#FFFFFF':'#152344',fontSize:15,fontWeight:'800'}}>{node.title}</Text><Text style={{color:active?'#FFFFFF':'#566078',fontSize:11,fontWeight:'700'}}>{done?'완료 ✓':node.progress}</Text></Pressable><View style={{marginTop:4,paddingHorizontal:7,paddingVertical:3,borderRadius:10,backgroundColor:'rgba(255,255,255,.93)'}}><Text style={{color:'#31462B',fontSize:10,fontWeight:'700'}}>{node.reward}</Text></View></View>})}
  </ImageBackground>
  {!morning&&wallet.localEarned>0?<Copy muted size={12}>아침 루틴을 마치면 적립한 시간을 쓸 수 있어요.</Copy>:null}
  <HabitOrderCard/><FreeStudyCard/>{error?<Copy muted>{error}</Copy>:null}
  <View style={u.between}><Copy size={20} weight="800">오늘 일정</Copy><Link label="전체 보기" onPress={()=>nav.navigate('Main',{screen:'Records',params:{section:'calendar'}})}/></View>
  {events.slice(0,2).map(event=><Pressable key={event.id} accessibilityRole="button" accessibilityLabel={event.title} onPress={()=>nav.navigate('DayDetail',{date:civil})} style={u.between}><Copy muted size={12}>{event.allDay?'종일':formatTime(event.startAt)}</Copy><View style={{flex:1}}><Copy weight="700">{event.title}</Copy></View><Icon name="chevron-forward" size={16}/></Pressable>)}
  {!events.length?<Copy muted size={13}>{schedule.loading?'일정 확인 중…':'등록된 일정이 없어요.'}</Copy>:null}{google.error?<Link label="구글 일정 다시 연결" onPress={()=>nav.navigate('SettingsHub')}/>:null}
  <Action secondary compact label="일정 추가" onPress={()=>nav.navigate('EventEdit',{date:civil})}/>
 </Page>;
}
