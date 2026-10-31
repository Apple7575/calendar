import React from 'react';
import {ImageBackground,Pressable,Switch,Text,View} from 'react-native';
import {RootScreenProps} from '../../navigation/types';
import {useTheme,useThemeControls} from '../../theme/ThemeContext';
import {useExperiencePreferences,setExperiencePreference} from '../../lib/experiencePreferences';
import {Action,CardView,Copy,Link,Page,u} from './ui';
import {MenuRow,Segments} from './experience';
import {AccountConnection} from './AccountConnection';
import {BoriActor} from './BoriActor';
import {worldImages} from './WorldStage';
export function SettingsHubScreen({navigation}:RootScreenProps<'SettingsHub'>){
 const go=(screen:keyof import('../../navigation/types').RootStackParamList)=>()=>navigation.navigate(screen as any);
 return <Page title="설정" right={<Link label="닫기" onPress={()=>navigation.goBack()}/>}>
  <View style={u.between}><View style={{flex:1}}><Copy size={20} weight="800">내게 맞는 하루로</Copy><Copy muted size={13}>루틴과 앱 설정을 정리해요.</Copy></View><BoriActor scene="B43" size={100}/></View>
  <CardView><Copy weight="800">매일의 실천</Copy><MenuRow title="아침·저녁 루틴" subtitle="구성 · 작은 목표 · 시간 · 순서" icon="sunny-outline" onPress={()=>navigation.navigate('RoutineSetup')}/><MenuRow title="하루 순서·60분 보너스" subtitle="과목별 집중 공부 · 어려운 것부터" icon="trail-sign-outline" onPress={go('HabitOrderSettings')}/><MenuRow title="제한 앱과 권한" subtitle="선택 앱 · 공용 시간 · 잠금 상태" icon="shield-checkmark-outline" onPress={go('RoutineScreenTime')}/><MenuRow title="보상·학습 규칙" subtitle="기본 보상과 추가 학습 설정" icon="gift-outline" onPress={go('StudyPreferences')}/><MenuRow title="내 단어장" icon="albums-outline" onPress={go('StudySettings')}/></CardView>
  <CardView><Copy weight="800">앱 설정</Copy><MenuRow title="소리와 화면" subtitle="효과음 · 진동 · 움직임 · 테마" icon="color-palette-outline" onPress={go('ExperienceSettings')}/><MenuRow title="알림과 연결" subtitle="알림 · 건강 · 캘린더" icon="notifications-outline" onPress={go('Settings')}/></CardView>
  <CardView><Copy weight="800">내 기록과 계정</Copy><AccountConnection/><MenuRow title="백업·복구" subtitle="마지막 백업 · 파일 보관 · 복원" icon="cloud-upload-outline" onPress={go('RoutineBackup')}/><MenuRow title="사진·식단·지출·목표" icon="grid-outline" onPress={go('LegacyInterests')}/><MenuRow title="일정 체크리스트" icon="list-outline" onPress={go('Routines')}/><MenuRow title="생활 리포트" icon="stats-chart-outline" onPress={go('LegacyReport')}/></CardView>
 </Page>;
}
export function ExperienceSettingsScreen({navigation}:RootScreenProps<'ExperienceSettings'>){
 const preferences=useExperiencePreferences(),{colors:c}=useTheme(),{theme,setThemeId,selectedThemeId}=useThemeControls(),[error,setError]=React.useState('');
 return <Page title="소리와 화면" right={<Link label="닫기" onPress={()=>navigation.goBack()}/>}>
  <CardView><Copy size={20} weight="800">편안한 반응</Copy>{([['sound','축하 효과음','10장 완료와 목표 완료 때만 짧게 들려요.'],['haptics','진동','버튼과 완료를 손끝으로 알려줘요.'],['motion','화면 움직임','기기의 동작 줄이기 설정도 항상 존중해요.']] as const).map(([key,title,description])=><View key={key} style={[u.between,{gap:16}]}><View style={{flex:1}}><Copy weight="700">{title}</Copy><Copy muted size={12}>{description}</Copy></View><Switch accessibilityLabel={title} value={preferences[key]} trackColor={{true:c.primary,false:c.border}} onValueChange={value=>{void setExperiencePreference(key,value).catch(()=>setError('설정을 저장하지 못했어요. 다시 시도해 주세요.'));}}/></View>)}<Copy muted size={12}>단어·예문 음성의 자동 재생과 배속은 학습 카드의 … 메뉴에서 따로 정해요.</Copy></CardView>
  <Copy weight="800">화면 테마</Copy><View style={{flexDirection:'row',gap:9}}>{([{id:'system',label:'시스템',image:worldImages.garden},{id:'routine',label:'라이트',image:worldImages.roomDay},{id:'dark',label:'다크',image:worldImages.roomNight}]as const).map(item=><Pressable key={item.id} accessibilityRole="radio" accessibilityLabel={`${item.label} 테마`} accessibilityState={{checked:selectedThemeId===item.id}} onPress={()=>setThemeId(item.id)} style={{flex:1,borderRadius:15,overflow:'hidden',borderWidth:2,borderColor:selectedThemeId===item.id?c.success:c.border}}><ImageBackground imageStyle={{width:'100%',height:'100%'}} source={item.image} style={{height:100,justifyContent:'flex-end',padding:7}}><Text style={{fontSize:13,fontWeight:'800',color:'#FFFFFF',backgroundColor:'rgba(12,35,55,.7)',textAlign:'center',padding:4,borderRadius:7}}>{item.label}</Text></ImageBackground></Pressable>)}</View><Copy muted size={12}>{selectedThemeId==='system'?'아이폰의 밝게·어둡게 설정을 따라가요.':'선택한 테마를 계속 사용해요. 낮·밤의 보리 장면은 시간에 맞춰 바뀌어요.'}</Copy>{error?<Copy>{error}</Copy>:null}
 </Page>;
}

