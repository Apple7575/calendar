import React from 'react';
import {Text,View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useNavigation} from '@react-navigation/native';
import type {NativeStackNavigationProp} from '@react-navigation/native-stack';
import type {RootStackParamList} from '../../navigation/types';
import {clock,estimateSeconds,mb,practiceStreak,scriptText,takeStatus,whenLabel} from './creatorModel';
import {useCreator} from './creatorStore';
import {Button,KindBadge,Row,SectionTitle} from './CreatorParts';
import {radius,type,useCreatorColors} from './creatorStyle';

/** 학습 탭 '유튜버' 칸(시안 1, 새 칸 B). 연속 연습 · 시작 두 개 · 대본 · 최근 찍은 영상. */
export function CreatorHome(){
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),c=useCreatorColors(),{state}=useCreator();
 const streak=practiceStreak(state.takes),takes=state.takes.slice(0,5);
 const countFor=(id:string)=>state.takes.filter(t=>t.scriptId===id).length;
 return <View>
  <View style={{backgroundColor:c.surface,borderRadius:radius.card,borderWidth:1,borderColor:c.line,padding:16,gap:16}}>
   <View>
    <Text style={[type.label,{color:c.text3}]}>연속 연습</Text>
    <View style={{flexDirection:'row',alignItems:'flex-end',justifyContent:'space-between'}}>
     <Text accessibilityLabel={`연속 연습 ${streak.days}일째`} style={[type.display,{color:c.text}]}>{streak.days}<Text style={[type.body,{color:c.text2}]}>일째</Text></Text>
     <Text style={[type.caption,{color:c.text2,textAlign:'right',paddingBottom:6}]}>{streak.today?`오늘 ${streak.today}번 찍었어요`:'오늘은 아직이에요'}{'\n'}이번 주 {streak.week}번</Text>
    </View>
   </View>
   <View style={{gap:8}}>
    <Button label="링크로 따라 하기" icon="link-outline" onPress={()=>nav.navigate('CreatorFollow')}/>
    <Button kind="sec" label="내 대본 쓰기" icon="create-outline" onPress={()=>nav.navigate('CreatorScript',{})}/>
   </View>
  </View>
  <SectionTitle title="대본" detail={`${state.scripts.length}개`}/>
  {state.scripts.length?state.scripts.map((s,i)=>{
   const n=countFor(s.id),secs=estimateSeconds(scriptText(s));
   return <Row key={s.id} first={i===0} icon="document-text-outline" title={s.title||'제목 없는 대본'} accessibilityLabel={`${s.title||'제목 없는 대본'} 대본 열기`} onPress={()=>nav.navigate('CreatorScript',{id:s.id})}
    subtitle={<View style={{flexDirection:'row',alignItems:'center',gap:6,marginTop:3,flexWrap:'wrap'}}><KindBadge kind={s.kind}/><Text style={[type.caption,{color:c.text2}]}>{secs?`약 ${clock(secs)}`:'빈 대본'} · {n?`${n}번 찍음`:'아직 안 찍음'}</Text></View>}/>;
  }):<Text style={[type.text,{color:c.text2,paddingVertical:12}]}>아직 대본이 없어요. 링크로 따라 하거나 내 대본을 써 보세요.</Text>}
  {takes.length?<>
   <SectionTitle title="최근 찍은 영상" detail="사진 앱에 있어요"/>
   {takes.map((t,i)=><Row key={t.id} first={i===0} icon="play-outline" title={`${t.scriptTitle||'대본'} · ${t.n}번째`} subtitle={`${whenLabel(t.at)} · ${clock(t.seconds)}${t.photosCleared?' · 사진 앱에서 지움':mb(t.sizeBytes)?` · ${mb(t.sizeBytes)}MB`:''}`}
    accessibilityLabel={`${t.scriptTitle} ${t.n}번째 돌아보기`} onPress={()=>nav.navigate('CreatorReview',{takeId:t.id})}
    right={<View style={{flexDirection:'row',alignItems:'center',gap:6}}><Text style={[type.label,{color:c.text2}]}>{takeStatus(t)}</Text><Ionicons name="chevron-forward" size={18} color={c.text3}/></View>}/>)}
  </>:null}
 </View>;
}
