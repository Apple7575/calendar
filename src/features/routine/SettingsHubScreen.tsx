import {AnimalCharacterPicker} from './AnimalCharacterPicker';
﻿import React from 'react';
import {Platform,Switch,View} from 'react-native';
import {RootScreenProps} from '../../navigation/types';
import {useTheme,useThemeControls} from '../../theme/ThemeContext';
import {useExperiencePreferences,setExperiencePreference} from '../../lib/experiencePreferences';
import {FEATURE_SWITCH_ROWS,SWITCHES,offRules,remoteOff,setFeatureSwitch,switchKeys,useDeviceSwitches,useFeatureSwitches,type SwitchKey} from '../../lib/featureSwitches';
import {CardView,Copy,Notice,Page,u} from './ui';
import {InfoTip} from './InfoTip';
import {space} from '../../theme/tokens';
import {MenuRow,Segments} from './experience';
import {AccountConnection} from './AccountConnection';
import {StrangeReportRow} from './StrangeReport';
import {setShowcase,useShowcase} from '../../lib/showcase';
import {useOptionalRoutine} from './RoutineProvider';
import {GATE_ENABLED,HOLD_SECONDS,loadPassMinutes,onPassMinutes,passMinutes,PASS_MINUTE_CHOICES,setPassMinutes} from '../../lib/useGate';
import {useHideLockSubject} from './useHideLockSubject';
/** 설정 묶음: 행 자체에 여백이 있어 카드 간격을 좁힌다. */
const group={gap:space.xxs,paddingBottom:space.xs};
export function SettingsHubScreen({navigation}:RootScreenProps<'SettingsHub'>){
 const go=(screen:keyof import('../../navigation/types').RootStackParamList)=>()=>navigation.navigate(screen as any),off=offRules(useFeatureSwitches()).length;
 return <Page title="나의 설정">
  <CardView style={group}><Copy variant="section">공부와 보상</Copy><MenuRow title="중요한 공부·첫 행동" subtitle="오늘·내일 계획 · 작은 시작 · 시간 사용 조건" icon="flag-outline" onPress={()=>navigation.navigate('PriorityPlan')}/>
  <MenuRow title="돈 보상·지출" subtitle="보상 금액 · 쓸 수 있는 돈 · 사용 내역" icon="wallet-outline" onPress={go('MoneyWallet')}/>
  <MenuRow title="규칙·새 기능 켜기·끄기" subtitle={off?`꺼진 규칙 ${off}개 · 눌러서 확인해요`:'모든 규칙이 켜져 있어요'} icon={off?'pause-circle-outline':'toggle-outline'} onPress={go('ExperienceSettings')}/></CardView>
  <CardView style={group}><Copy variant="section">매일의 실천</Copy><MenuRow title="아침·저녁 루틴" subtitle="구성 · 작은 목표 · 시간 · 순서" icon="sunny-outline" onPress={()=>navigation.navigate('RoutineSetup')}/><MenuRow title="하루 순서·60분 보너스" subtitle="과목별 집중 공부 · 어려운 것부터" icon="trail-sign-outline" onPress={go('HabitOrderSettings')}/><MenuRow title="제한 앱과 권한" subtitle="선택 앱 · 공용 시간 · 잠금 상태" icon="shield-checkmark-outline" onPress={go('RoutineScreenTime')}/><MenuRow title="보상·학습 규칙" subtitle="기본 보상과 추가 학습 설정" icon="gift-outline" onPress={go('StudyPreferences')}/><MenuRow title="내 단어장" icon="albums-outline" onPress={go('StudySettings')}/></CardView>
  <CardView style={group}><Copy variant="section">오늘의 사진</Copy><MenuRow title="얼굴·착샷 찍기" subtitle="두 장을 한 번에 · 이 기기에만" icon="camera-outline" onPress={go('DailyLook')}/></CardView>
  <CardView style={group}><Copy variant="section">친구와 화면</Copy><MenuRow title="동물 친구 동작 검수" subtitle="4캐릭터 · 60동작 · 대표 프레임" icon="paw-outline" onPress={go('AnimalPreview')}/><MenuRow title="소리·진동·모션·화면" subtitle="내게 편안한 반응으로" icon="color-palette-outline" onPress={go('ExperienceSettings')}/><MenuRow title="알림·연결 상세 설정" subtitle="기존 알림 · 건강 · 캘린더 설정" icon="notifications-outline" onPress={go('Settings')}/></CardView>
  <CardView style={group}><Copy variant="section">내 기록과 계정</Copy><AccountConnection/><MenuRow title="AI 사용·비용" subtitle="오늘 기능별 횟수 · 이번 달 비용 · 80% 알림" icon="speedometer-outline" onPress={go('AiUsage')}/><MenuRow title="백업·복구" subtitle="마지막 백업 · 파일 보관 · 복원" icon="cloud-upload-outline" onPress={go('RoutineBackup')}/><MenuRow title="모든 기록·기존 도구" subtitle="사진 · 식단 · 지출 · 목표 등 기존 기능" icon="grid-outline" onPress={go('LegacyInterests')}/><MenuRow title="이전 캘린더 루틴" icon="list-outline" onPress={go('Routines')}/><MenuRow title="기존 일기·생활 리포트" icon="stats-chart-outline" onPress={go('LegacyReport')}/><MenuRow title="이번 빌드 확인" subtitle="실기기 확인 항목 · PM에게 보낼 글 복사" icon="checkbox-outline" onPress={go('BuildCheck')}/><MenuRow title="이상해요 목록" subtitle="남긴 것 보기·복사 · 두 손가락으로 길게 누르면 어디서든 남겨요" icon="list-outline" onPress={go('StrangeList')}/><StrangeReportRow where="settings"/></CardView>
 </Page>;
}
export function ExperienceSettingsScreen({navigation}:RootScreenProps<'ExperienceSettings'>){
 const preferences=useExperiencePreferences(),features=useDeviceSwitches(),off=offRules(useFeatureSwitches()),{colors:c}=useTheme(),{themeId,night,setThemeId}=useThemeControls(),[error,setError]=React.useState('');
 const [pass,setPass]=React.useState(passMinutes());
 React.useEffect(()=>{const off=onPassMinutes(setPass);void loadPassMinutes().then(setPass);return off;},[]);
 const [hideSubject,setHideSubject]=useHideLockSubject();
 return <Page title="소리와 화면">
  <ShowcaseSwitch/>
  <CardView><View style={u.between}><Copy variant="section">편안한 반응</Copy><InfoTip text={'단어·예문 음성의 자동 재생과 배속은 학습 카드의 … 메뉴에서 따로 정해요.'} label="편안한 반응 도움말"/></View>{([['sound','축하 효과음','10장 완료와 목표 완료 때만 짧게 들려요.'],['haptics','진동','버튼과 완료를 손끝으로 알려줘요.'],['motion','화면 움직임','기기의 동작 줄이기 설정도 항상 존중해요.']] as const).map(([key,title,description])=><View key={key} style={[u.between,{gap:space.md}]}><View style={{flex:1}}><Copy variant="label">{title}</Copy><Copy muted variant="caption">{description}</Copy></View><Switch accessibilityLabel={title} value={preferences[key]} trackColor={{true:c.primary,false:c.border}} onValueChange={value=>{void setExperiencePreference(key,value).catch(()=>setError('설정을 저장하지 못했어요. 다시 시도해 주세요.'));}}/></View>)}</CardView>
  {GATE_ENABLED&&Platform.OS==='ios'?<CardView><Copy variant="section">앱 입장 체크</Copy><Copy muted variant="caption">{`입장 체크(두 손가락 ${HOLD_SECONDS}초 또는 단어 10장 보기)를 하면 최대 이만큼의 입장권을 받아요. 남은 총시간 범위에서만 쓸 수 있고, 쓴 만큼 남은 시간에서 빠져요. 끄려면 아래 '새 기능 켜기·끄기'에서 꺼요.`}</Copy><Segments value={String(pass)} onChange={v=>{void setPassMinutes(Number(v))}} items={PASS_MINUTE_CHOICES.map(n=>({id:String(n),label:n+'분'}))}/></CardView>:null}
  {Platform.OS==='ios'?<CardView><Copy variant="section">잠금 화면</Copy><View style={[u.between,{gap:space.md}]}><View style={{flex:1}}><Copy variant="label">잠금 화면·알림에 과목 숨기기</Copy><Copy muted variant="caption">켜면 잠금 화면 집중 카드와 다음 공부 알림에 과목 대신 '집중 공부'로, 루틴 카드의 단계 이름은 '루틴 단계'로 보여요. 목표 위젯의 이유 줄은 사라져요. 옆 사람이 볼 수 있을 때 켜 두세요.</Copy></View><Switch accessibilityLabel="잠금 화면·알림에 과목 숨기기" value={hideSubject} trackColor={{true:c.primary,false:c.border}} onValueChange={setHideSubject}/></View></CardView>:null}
  <SwitchCard title="새 기능 켜기·끄기" keys={FEATURE_SWITCH_ROWS.map(([key])=>key)} features={features} color={c} onError={()=>setError('설정을 저장하지 못했어요. 다시 시도해 주세요.')} note="문제가 보이면 끄세요. 꺼도 기록과 보상은 그대로예요."/>
  {switchKeys('rule').length?<SwitchCard title={off.length?`규칙 켜기·끄기 · 꺼진 규칙 ${off.length}개`:'규칙 켜기·끄기'} keys={switchKeys('rule')} features={features} color={c} onError={()=>setError('설정을 저장하지 못했어요. 다시 시도해 주세요.')} note="끄면 그때부터 새 보상·벌점만 멈춰요. 이미 받은 보상과 낸 벌점은 되돌리지 않고, 다시 켜도 꺼 둔 동안의 몫을 몰아서 계산하지 않아요."/>:null}
  <AnimalCharacterPicker/>
  <CardView><View style={u.between}><Copy variant="section">화면 모드</Copy><InfoTip text={['밤 9시부터 새벽 4시 30분까지 자동으로 밤 화면이 돼요.','고른 모드는 4시 30분에 돌아와요.']} label="화면 모드 도움말"/></View><Segments value={themeId} items={[{id:'dark',label:'다크'},{id:'routine',label:'라이트'}]} onChange={setThemeId}/>{night?<Copy variant="caption" muted>지금은 밤 화면이에요.</Copy>:null}</CardView>{error?<Notice tone="error">{error}</Notice>:null}
 </Page>;
}


/** BL-25 스위치 묶음. 스위치는 기기 값을 보여 주고, 원격으로 꺼진 것은 한 줄로 알린다. */
function SwitchCard({title,keys,features,color,onError,note}:{title:string;keys:readonly SwitchKey[];features:Record<SwitchKey,boolean>;color:{primary:string;border:string};onError:()=>void;note:string}){
 return <CardView><Copy variant="section">{title}</Copy>{keys.map(key=>{const {title:name,description}=SWITCHES[key];return <View key={key} style={[u.between,{gap:space.md}]}><View style={{flex:1}}><Copy variant="label">{name}</Copy><Copy muted variant="caption">{description}</Copy>{remoteOff(key)?<Copy variant="caption">원격으로 꺼져 있어요(팀이 문제를 고치는 중).</Copy>:null}</View><Switch accessibilityLabel={name} value={features[key]} trackColor={{true:color.primary,false:color.border}} onValueChange={value=>{void setFeatureSwitch(key,value).catch(onError);}}/></View>})}<Copy muted size={12}>{note}</Copy></CardView>;
}

/** BL-39 예시 기록 모드 스위치. 켠 상태는 메모리에만 두고, 집중 타이머가 도는 중에는 켜지 않는다. */
function ShowcaseSwitch(){
 const on=useShowcase(),timer=useOptionalRoutine()?.data.bookTimer,{colors:c}=useTheme(),busy=!!timer&&timer.phase!=='idle';
 return <CardView><View style={u.between}><Copy variant="section">예시 기록 모드</Copy><InfoTip text={['포트폴리오 캡처용이에요. 내 기록 대신 예시 30일을 보여 줘요.','실제 기록·보상·잠금은 그대로이고, 앱을 다시 열면 꺼져요.']} label="예시 기록 모드 도움말"/></View><View style={[u.between,{gap:space.md}]}><View style={{flex:1}}><Copy variant="label">예시 기록으로 보기</Copy></View><Switch testID="showcase-switch" accessibilityLabel="예시 기록 모드" value={on} disabled={busy&&!on} trackColor={{true:c.primary,false:c.border}} onValueChange={setShowcase}/></View>{busy&&!on?<Copy muted size={12}>집중 타이머가 도는 중에는 켤 수 없어요.</Copy>:null}</CardView>;
}
