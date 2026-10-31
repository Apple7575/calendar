import React,{useState} from 'react';
import {ImageBackground,Pressable,Text,View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {routineActivities,isActivityComplete,routineStreak} from '../../lib/routineActivity';
import {boriWeek,boriStageRank} from '../../lib/boriGrowth';
import {addDays} from '../../lib/dateUtils';
import {useRoutine} from './RoutineProvider';
import {CardView,Copy,Icon,Link,Page,u} from './ui';
import {Segments,SettingsButton} from './experience';
import {boriStageLabels} from './boriAssets';
import {BoriActor} from './BoriActor';
import {ActingId} from './actingAssets';
import {worldImages} from './WorldStage';
export function BoriHomeScreen(){
 const {data,dayKey,now}=useRoutine(),nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{colors:c}=useTheme();
 const night=now.getHours()>=18||now.getHours()<4,stage=data.boriStage??'sprout',week=boriWeek(data,dayKey),streak=routineStreak(data,dayKey),books=(data.bookSessions?.filter(s=>s.note.trim()).length??0)+(data.handwritingReceipts?.length??0);
 const [place,setPlace]=useState<'room'|'garden'>('room'),[scene,setScene]=useState<ActingId|null>(null);
 const act=scene??(night?'B45':data.bookTimer?.phase==='focus'?'B36':'B44');
 return <Page title={place==='room'?'보리의 방':'보리의 정원'} right={<SettingsButton/>}>
  <Segments value={place} onChange={value=>{setPlace(value);setScene(null)}} items={[{id:'room',label:'방'},{id:'garden',label:'정원'}]}/>
  <ImageBackground imageStyle={{width:'100%',height:'100%'}} testID="bori-living-space" source={worldImages[place==='garden'?'garden':night?'roomNight':'roomDay']} resizeMode="cover" style={{height:430,borderRadius:18,overflow:'hidden'}}>
   <View style={{position:'absolute',top:16,left:16,right:16}}><View style={{alignSelf:'flex-start',backgroundColor:'rgba(255,255,255,.93)',padding:12,borderRadius:18}}><Text style={{color:'#17284B',fontSize:15,fontWeight:'700'}}>{scene==='B41'?'물 한 모금, 쑥쑥!':scene==='B17'?'어떤 이야기가 있을까?':night?'편하게 쉬었다 가요.':'왔구나! 여기 앉아.'}</Text></View></View>
   <View style={{position:'absolute',bottom:32,left:'50%',marginLeft:-135,width:270}}><BoriActor key={`${scene}-${place}`} size={270} scene={act}/></View>
   <View style={{position:'absolute',bottom:14,left:10,right:10,flexDirection:'row',justifyContent:'space-between'}}>{([{id:'B17',label:'책 읽기',icon:'book'},{id:'B41',label:'화분 돌보기',icon:'leaf'},{id:'B45',label:'쉬기',icon:'moon'}]as const).map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.label} onPress={()=>setScene(item.id)} style={{backgroundColor:'rgba(255,255,255,.94)',paddingVertical:10,paddingHorizontal:13,borderRadius:20,flexDirection:'row',alignItems:'center',gap:5}}><Icon name={item.icon} size={17} color="#349A25"/><Text style={{color:'#17284B',fontSize:11,fontWeight:'800'}}>{item.label}</Text></Pressable>)}</View>
  </ImageBackground>
  <CardView><View style={u.between}><View><Copy muted size={12}>함께 실천한 날</Copy><Copy size={28} weight="800">{streak.completedDays.length}일</Copy></View><View><Copy muted size={12}>남긴 공부</Copy><Copy size={28} weight="800">{books}회</Copy></View><View><Copy muted size={12}>이번 주 복습</Copy><Copy size={28} weight="800">{week.reviewedCards}장</Copy></View></View></CardView>
  <View style={u.between}><Copy size={21} weight="800">{boriStageLabels[stage]}</Copy><Copy muted size={12}>쉬어도 성장은 남아요</Copy></View>
  <View style={{flexDirection:'row',gap:8}}>{(['sprout','growing','blooming']as const).map(s=><View key={s} style={{flex:1,alignItems:'center',borderRadius:18,borderWidth:stage===s?2:1,borderColor:stage===s?c.success:c.border,paddingVertical:10}}><BoriActor stage={s} scene="B08" size={78}/><Copy size={11} weight="800">{boriStageLabels[s]}</Copy><Copy size={10} muted>{boriStageRank[s]<=boriStageRank[stage]?'함께한 모습':'성장 미리보기'}</Copy></View>)}</View>
  <Copy size={21} weight="800">함께한 기록</Copy>
  {Array.from({length:7},(_,i)=>addDays(dayKey,-i)).filter(key=>routineActivities(data,key).some(isActivityComplete)).map(key=><Pressable key={key} accessibilityRole="button" accessibilityLabel={`${key} 발자취`} onPress={()=>nav.navigate('DayDetail',{date:key})} style={[u.between,{paddingVertical:12,borderBottomWidth:1,borderColor:c.border}]}><View style={{flex:1}}><Copy weight="700">{key===dayKey?'오늘':key}</Copy><Copy muted size={12}>{routineActivities(data,key).filter(isActivityComplete).map(a=>a.title).join(' · ')}</Copy></View><Icon name="chevron-forward"/></Pressable>)}
  {!streak.completedDays.length?<Copy muted>첫 실천을 마치면 여기에 남아요.</Copy>:null}
  <Link label="모든 실천 기록 보기" onPress={()=>nav.navigate('Main',{screen:'Records',params:{section:'stats'}})}/>
 </Page>;
}
