// 집중 첫 화면(대표님 11/16 승인 시안 1): 말하기 첫 화면과 같은 짜임. 큰 제목 "집중", 글래스 ‹ + ⋯,
// 지금 공부 카드 → 단계 막대 → 연두 큰 알약 → 과목 표지 타일 → 공부 중 적어 둔 것 → 최근 공부.
// 시작·계획 저장은 학습 탭과 같은 useFocusRamp, 과목 바꾸기는 공부 중이면 지금처럼 책 공부 화면(전환 확인·벌점)으로 간다.
import React,{useEffect,useMemo,useRef,useState} from 'react';
import {Pressable,StyleSheet,Switch,Text,View} from 'react-native';
import {useIsFocused} from '@react-navigation/native';
import {StatusBar} from 'expo-status-bar';
import {SUBJECTS} from '../../lib/bookStudy';
import {focusTheme} from '../../theme/themes';
import {ThemeOverride} from '../../theme/ThemeContext';
import {RootScreenProps} from '../../navigation/types';
import {isUserSubject,subjectCover} from '../../lib/focusSubjects';
import {lastStudiedLabel,recentMeta,recentPlanTexts,recentStudies,todayFocusMinutes} from '../../lib/focusHome';
import {openParking,parkingCardLines,PARKING_CARD_LINES,toggleParking} from '../../lib/focusParking';
import {updateParking} from '../../lib/focusParkingStore';
import {FOCUS_NOISE_LABEL,type FocusNoise} from '../../lib/focusNoise';
import {saveFocusNoise} from '../../lib/focusNoisePrefs';
import {deskPhotoFirstFocusAhead} from '../../lib/deskPhoto';
import {tapLight} from '../../lib/haptics';
import {useShowcase} from '../../lib/showcase';
import {useRoutine} from './RoutineProvider';
import {Icon,Page} from './ui';
import {RadioCover} from './RadioCovers';
import {GlassButton} from './radio/GlassButton';
import {GlassPopover,usePopoverAnchor} from './radio/GlassPopover';
import {GlassCard,QuestionLine,SectionHead} from './speaking/SpeakingRows';
import {useParkingNotes} from './FocusParking';
import {useFocusNoiseChoice} from './FocusMenu';
import {useRestAlarmSetting} from './useRestAlarmSetting';
import {FeatureBoundary} from './FeatureBoundary';
import {DeskPhotoMorningRow} from './DeskPhoto';
import {FG,FOCUS_ACCENT,FOCUS_ON_ACCENT,FOCUS_RED_TEXT,FocusPill,FocusPopRow,FocusSheet,MUTED,SEP,StageBar} from './focus/FocusGlass';
import {FocusFriendArt} from './focus/FocusFriendArt';
import {FocusPlanSheet} from './focus/FocusPlanSheet';
import {SubjectAddSheet,SubjectManageSheet} from './focus/SubjectSheets';
import {PLAN_REWARD_MINUTES,STAGE_MINUTES,setFocusPick,useFocusPick,useFocusPlanQuestion,useFocusRamp} from './focus/useFocusRamp';
import {useFocusSubjects} from './focus/useUserSubjects';

/** 단계 도움말(예전 학습 탭 카드의 ⓘ 글 그대로). 지금 상태에 맞는 줄만. */
export function stageHelp({needsPlan,expired,resting,hasDraft}:{needsPlan:boolean;expired:boolean;resting:boolean;hasDraft:boolean}):string[]{
 const writing=hasDraft?[]:['필기 돈 보상은 100자당 500원이에요.'];
 if(needsPlan)return ['다음은 2분 공부예요. 사진을 확인하면 계획 1분과 단계 1분을 함께 받아요.',...(expired?[]:['집중 공부를 2시간 쉬면 계획부터 다시 시작해요.']),...writing];
 if(resting)return ['쉬는 시간은 공부 시간에 포함되지 않아요.','지금까지 공부한 시간과 필기는 그대로예요.'];
 return ['25분을 채우면 다시 2분부터 시작해요.','집중 공부를 2시간 쉬면 계획부터 다시 시작해요.',...writing];
}

export function FocusHomeScreen({navigation:nav,route}:RootScreenProps<'FocusHome'>){
 const {data,dayKey,ready}=useRoutine(),focused=useIsFocused();
 const ramp=useFocusRamp(),{status,until,active,resting,breakClock,stageReward,busy,error,openTimer}=ramp;
 const pick=useFocusPick(),currentSubject=data.outputDraft?.subject??(data.bookTimer?.phase!=='idle'?data.bookTimer?.subject:undefined);
 // 학습 탭과 같은 규칙: 공부가 진행 중이면 그 과목, 아니면 고른 과목.
 const underWay=!!currentSubject&&!status.needsPlan,chosen=underWay?currentSubject!:pick??currentSubject??SUBJECTS[0];
 const {subjects,mine}=useFocusSubjects(currentSubject),locked=!ready||!!data.handwritingPending;
 const choose=(subject:string)=>{if(locked)return;if(underWay&&subject!==currentSubject){nav.navigate('BookStudy',{subject});return;}setFocusPick(subject);};
 const [planOpen,setPlanOpen]=useState(route.params?.plan===true),[planText,setPlanText]=useState(''),[addOpen,setAddOpen]=useState(false),[manage,setManage]=useState<{name?:string}|null>(null),[helpOpen,setHelpOpen]=useState(false);
 const backToPlan=useRef(false);
 // 이미 열린 화면으로 다시 "계획 쓰기"가 오면(학습 탭 버튼) 그때도 시트를 연다. 한 번 쓰고 지운다.
 useEffect(()=>{if(!route.params?.plan)return;setPlanOpen(true);nav.setParams({plan:undefined});},[route.params?.plan]);// eslint-disable-line react-hooks/exhaustive-deps
 useFocusPlanQuestion(focused&&ready&&planOpen&&status.needsPlan);
 const add=usePopoverAnchor(),more=usePopoverAnchor();
 const openAdd=(fromPlan=false)=>{backToPlan.current=fromPlan;if(fromPlan)setPlanOpen(false);setAddOpen(true);};
 const closeAdd=()=>{setAddOpen(false);if(backToPlan.current){backToPlan.current=false;setPlanOpen(true);}};
 const savePlan=async()=>{if(await ramp.submit(chosen,planText)){setPlanText('');setPlanOpen(false);}};
 // 시계가 1초마다 다시 그리므로 기록에서 뽑는 줄은 기록이 바뀔 때만 다시 센다.
 const {today,recent,planChips,lastLabel}=useMemo(()=>({today:todayFocusMinutes(data,dayKey),recent:recentStudies(data),planChips:recentPlanTexts(data),lastLabel:Object.fromEntries(subjects.map(n=>[n,lastStudiedLabel(data,n,dayKey)])) as Record<string,string>}),[data.bookSessions,data.focusPlans,data.handwritingReceipts,data.focusBreakPayouts,dayKey,subjects]);// eslint-disable-line react-hooks/exhaustive-deps
 const shown=resting?.subject??chosen,planLine=status.needsPlan?'오늘 공부할 계획 한 줄을 적어요':status.plan?.text||'계획 없이 이어서 공부해요';
 const stateLine=resting?(resting.running?'쉬는 중':'휴식 일시정지')+' · '+breakClock:active?'공부 진행 중 · '+(status.level||1)+'단계':'오늘 '+today+'분 · '+(status.level||0)+'단계까지';
 const help=stageHelp({needsPlan:status.needsPlan,expired:status.expired,resting:!!resting,hasDraft:!!data.outputDraft});

 return <ThemeOverride theme={focusTheme}><StatusBar style="light"/><Page title="집중" showHeader={false}>
  <View style={s.top}>
   <GlassButton icon="chevron-back" label="뒤로" onPress={()=>nav.goBack()}/>
   <View style={s.topRight}>
    <View ref={add.ref} collapsable={false}><GlassButton icon="add" label="과목 추가" onPress={()=>openAdd()}/></View>
    <View ref={more.ref} collapsable={false}><GlassButton icon="ellipsis-horizontal" label="집중 메뉴" onPress={more.show}/></View>
   </View>
  </View>
  <Text accessibilityRole="header" style={s.big}>집중</Text>
  <FocusHomeMenu open={more.open} anchor={more.anchor} onClose={more.close} go={(fn:()=>void)=>{more.close();fn();}}
   onFriends={()=>nav.navigate('ExperienceSettings')} onSubjects={()=>setManage({})} onRecords={()=>nav.navigate('StudyLog',{tab:'focus'})} onHelp={()=>setHelpOpen(true)}/>

  {status.needsPlan&&deskPhotoFirstFocusAhead(data,dayKey)?<FeatureBoundary name="deskPhotoMorning" fallback={null}><DeskPhotoMorningRow today={dayKey}/></FeatureBoundary>:null}
  <Pressable testID="focus-now-card" accessibilityRole="button" accessibilityLabel={'지금 공부 · '+shown+' · '+planLine+' · '+stateLine} onPress={()=>setPlanOpen(true)} style={({pressed})=>({opacity:pressed?.85:1})}>
   <GlassCard style={s.now}>
    <FocusFriendArt size={64}/>
    <View style={{flex:1,minWidth:0}}>
     <Text numberOfLines={1} style={s.meta}>{shown+' · 오늘 계획'}</Text>
     <Text numberOfLines={2} style={s.nowTitle}>{planLine}</Text>
     <Text numberOfLines={1} style={s.meta}>{stateLine}</Text>
    </View>
   </GlassCard>
  </Pressable>
  <StageBar stages={STAGE_MINUTES} level={status.needsPlan?0:status.level}/>
  <View style={{gap:8}}>
   {status.needsPlan?<FocusPill big tone="accent" icon="create-outline" text="오늘 계획 쓰기" testID="focus-home-cta" disabled={!ready} onPress={()=>setPlanOpen(true)}/>
   :resting?<><FocusPill big tone="accent" icon="play" text="쉬는 시간 건너뛰고 공부하기" testID="focus-home-cta" loading={busy} disabled={!ready||busy} onPress={()=>void ramp.start(chosen)}/><FocusPill big tone="glass" text="큰 타이머 보기" onPress={openTimer}/></>
   :active?<FocusPill big tone="accent" icon="timer-outline" text="큰 타이머 열기" testID="focus-home-cta" onPress={openTimer}/>
   :<FocusPill big tone="accent" icon="play" text={until+'분까지 집중 시작 · +'+stageReward+'분'} label={until+'분까지 집중 시작'} testID="focus-home-cta" loading={busy} disabled={!ready||busy||!chosen.trim()} onPress={()=>void ramp.start(chosen)}/>}
   {error&&!planOpen?<Text accessibilityLiveRegion="polite" style={s.error}>{error}</Text>:null}
  </View>

  <SectionHead title="과목"/>
  {data.handwritingPending?<Text style={s.note}>필기 확인을 마친 뒤 과목을 바꿀 수 있어요.</Text>:null}
  <View style={s.grid}>
   {subjects.map(name=>{const on=name===chosen,own=isUserSubject(name,mine);return <Pressable key={name} testID={'subject-tile:'+name} accessibilityRole="button" accessibilityLabel={name+' 과목 · '+lastLabel[name]} accessibilityHint="길게 누르면 과목 관리" accessibilityState={{selected:on,disabled:locked}} disabled={locked} onPress={()=>choose(name)} onLongPress={()=>setManage({name})} style={({pressed})=>[s.tile,{opacity:locked?.5:pressed?.75:1}]}>
    <View style={[s.tileArt,on?{borderColor:FOCUS_ACCENT}:null]}>
     <RadioCover id={subjectCover(name,mine)} label={name} size="player"/>
     {own?<View style={s.mine}><Text style={s.mineText}>내 과목</Text></View>:null}
    </View>
    <Text numberOfLines={1} style={s.tileCap}><Text style={s.tileName}>{name}</Text>{' · '+lastLabel[name]}</Text>
   </Pressable>})}
   <Pressable testID="subject-tile-add" accessibilityRole="button" accessibilityLabel="과목 추가" onPress={()=>openAdd()} style={({pressed})=>[s.tile,{opacity:pressed?.75:1}]}>
    <View style={[s.tileArt,s.addTile]}><Icon name="add" size={30} color={FG}/><Text style={s.addText}>과목 추가</Text></View>
    <Text style={s.tileCap}> </Text>
   </Pressable>
  </View>

  <ParkingSection/>

  <SectionHead title="최근 공부" onPress={()=>nav.navigate('StudyLog',{tab:'focus'})} label="공부 기록 보기"/>
  {recent.length?<View>{recent.map((row,i)=><QuestionLine key={row.key} testID={'recent-study:'+row.key} meta={recentMeta(row,dayKey)} title={row.text||row.subject+' 공부'} desc={row.minutes>0?'+'+row.minutes+'분':undefined} cover={subjectCover(row.subject,mine)} divider={i<recent.length-1}
   pill={row.plan?<FocusPill icon="refresh" text="이 계획으로 다시" label={row.text+' 이 계획으로 다시'} disabled={!ready||!status.needsPlan} onPress={()=>{setFocusPick(row.plan!.subject);setPlanText(row.plan!.text);setPlanOpen(true);}}/>:undefined}/>)}</View>
  :<Text style={s.note}>아직 공부 기록이 없어요. 공부를 마치면 여기에 모여요.</Text>}
  <View style={{height:24}}/>

  <FocusPlanSheet open={planOpen} onClose={()=>setPlanOpen(false)} writable={status.needsPlan} subjects={subjects} subject={chosen} onSubject={choose} plan={planText} onPlan={setPlanText} recent={planChips}
   onAddSubject={()=>openAdd(true)} onSave={()=>void savePlan()} busy={busy} ready={ready} error={error} reward={PLAN_REWARD_MINUTES} expired={status.expired} current={status.plan?{subject:status.plan.subject,text:status.plan.text}:undefined}/>
  <SubjectAddSheet open={addOpen} onClose={closeAdd} list={mine} onAdded={name=>{if(!underWay)setFocusPick(name);closeAdd();}}/>
  <SubjectManageSheet open={!!manage} onClose={()=>setManage(null)} list={mine} focusName={manage?.name}/>
  <FocusSheet open={helpOpen} onClose={()=>setHelpOpen(false)} label="단계 도움말" title="단계 도움말" testID="focus-stage-help">
   {help.map(line=><View key={line} style={s.helpRow}><Text style={s.bullet}>•</Text><Text style={s.helpLine}>{line}</Text></View>)}
   <FocusPill big tone="glass" text="닫기" label="단계 도움말 닫기" onPress={()=>setHelpOpen(false)}/>
  </FocusSheet>
 </Page></ThemeOverride>;
}

/** ⋯ 메뉴: 집중 설정(집중 소리·휴식 알람·장면별 친구), 과목 관리, 공부 기록, 단계 도움말. */
function FocusHomeMenu({open,anchor,onClose,go,onFriends,onSubjects,onRecords,onHelp}:{open:boolean;anchor:Parameters<typeof GlassPopover>[0]['anchor'];onClose:()=>void;go:(fn:()=>void)=>void;onFriends:()=>void;onSubjects:()=>void;onRecords:()=>void;onHelp:()=>void}){
 const noise=useFocusNoiseChoice(),lastKind=useRef<FocusNoise>('rain'),[alarmOn,setAlarmOn]=useRestAlarmSetting(),[problem,setProblem]=useState('');
 if(noise!=='off')lastKind.current=noise;
 const pickNoise=(on:boolean)=>{setProblem('');void saveFocusNoise(on?lastKind.current:'off').catch(()=>setProblem('소리 설정을 저장하지 못했어요. 다시 눌러 주세요.'))};
 return <GlassPopover open={open} onClose={onClose} anchor={anchor} place="below" align="right" width={260} height={330} label="집중 메뉴">
  <View style={{paddingVertical:6}}>
   <Text style={s.popHead}>집중 설정</Text>
   <SwitchRow label="집중 소리" sub={noise==='off'?'꺼짐':FOCUS_NOISE_LABEL[noise]} value={noise!=='off'} onChange={pickNoise}/>
   <SwitchRow label="휴식 알람" sub={alarmOn?'켜짐':'꺼짐'} value={alarmOn} onChange={on=>{tapLight();setAlarmOn(on)}}/>
   <FocusPopRow label="장면별 친구" icon="chevron-forward" onPress={()=>go(onFriends)}/>
   <View style={s.popSep}/>
   <FocusPopRow label="과목 관리" icon="albums-outline" onPress={()=>go(onSubjects)}/>
   <FocusPopRow label="공부 기록" icon="time-outline" onPress={()=>go(onRecords)}/>
   <FocusPopRow label="단계 도움말" icon="help-circle-outline" onPress={()=>go(onHelp)}/>
   {problem?<Text style={[s.error,{paddingHorizontal:16}]}>{problem}</Text>:null}
  </View>
 </GlassPopover>;
}
function SwitchRow({label,sub,value,onChange}:{label:string;sub:string;value:boolean;onChange:(on:boolean)=>void}){
 return <View style={s.switchRow}>
  <View style={{flex:1}}><Text style={s.popText}>{label}</Text><Text style={s.popSub}>{sub}</Text></View>
  <Switch accessibilityRole="switch" accessibilityLabel={label} accessibilityState={{checked:value}} value={value} onValueChange={onChange} trackColor={{true:FOCUS_ACCENT,false:'rgba(120,120,128,0.32)'}} thumbColor="#FFFFFF"/>
 </View>;
}

/** 공부 중 적어 둔 것(타이머 ⋯ → 떠오른 것 적어 두기). 학습 탭 카드와 같은 규칙: 남은 줄이 없거나 샘플 모드면 안 보인다. */
function ParkingSection(){
 const list=useParkingNotes(),showcase=useShowcase(),[all,setAll]=useState(false),lines=parkingCardLines(list);
 if(showcase||!lines.length)return null;
 const tick=(id:string)=>{tapLight();void updateParking(rows=>toggleParking(rows,id)).catch(()=>{});};
 return <View>
  <SectionHead title="공부 중 적어 둔 것" count={String(openParking(list).length)}/>
  {(all?list:lines).map(n=><Pressable key={n.id} accessibilityRole="checkbox" accessibilityState={{checked:!!n.done}} accessibilityLabel={n.text} onPress={()=>tick(n.id)} style={s.park}>
   <View style={[s.check,n.done?s.checkOn:null]}>{n.done?<Icon name="checkmark" size={13} color={FOCUS_ON_ACCENT}/>:null}</View>
   <Text style={[s.parkText,n.done?{color:MUTED,textDecorationLine:'line-through'}:null]}>{n.text}</Text>
  </Pressable>)}
  {!all&&list.length>PARKING_CARD_LINES?<Pressable accessibilityRole="button" onPress={()=>setAll(true)} style={{minHeight:44,justifyContent:'center'}}><Text style={{color:FOCUS_ACCENT,fontWeight:'700'}}>{'모두 보기 ('+list.length+')'}</Text></Pressable>:null}
 </View>;
}

const s=StyleSheet.create({
 top:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',paddingTop:4},topRight:{flexDirection:'row',gap:8},
 big:{fontSize:34,lineHeight:41,fontWeight:'800',letterSpacing:-.6,color:FG},
 now:{flexDirection:'row',alignItems:'center',gap:12,padding:10},
 meta:{color:MUTED,fontSize:12,fontWeight:'600'},nowTitle:{color:FG,fontSize:15,lineHeight:20,fontWeight:'700',marginVertical:2},
 error:{color:FOCUS_RED_TEXT,fontSize:12.5},note:{color:MUTED,fontSize:12.5,lineHeight:18},
 grid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between',rowGap:16},
 tile:{width:'48%',gap:4},tileArt:{borderRadius:14,borderWidth:2,borderColor:'transparent',overflow:'hidden'},
 tileCap:{color:MUTED,fontSize:12,marginTop:2},tileName:{color:FG,fontWeight:'700'},
 mine:{position:'absolute',left:6,top:6,paddingHorizontal:6,paddingVertical:1,borderRadius:6,backgroundColor:'rgba(196,234,137,0.92)'},mineText:{color:FOCUS_ON_ACCENT,fontSize:10,fontWeight:'700'},
 addTile:{aspectRatio:1,borderStyle:'dashed',borderColor:'rgba(255,255,255,0.3)',borderWidth:1.5,alignItems:'center',justifyContent:'center',gap:4},addText:{color:'rgba(255,255,255,0.75)',fontSize:12},
 park:{flexDirection:'row',alignItems:'center',gap:10,minHeight:44,paddingVertical:8,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:SEP},
 check:{width:22,height:22,borderRadius:11,borderWidth:1.5,borderColor:'rgba(255,255,255,0.4)',alignItems:'center',justifyContent:'center'},checkOn:{backgroundColor:FOCUS_ACCENT,borderColor:FOCUS_ACCENT},
 parkText:{flex:1,color:FG,fontSize:14},
 popHead:{color:MUTED,fontSize:12,fontWeight:'700',paddingHorizontal:16,paddingTop:6,paddingBottom:2},
 popSep:{height:StyleSheet.hairlineWidth,backgroundColor:'rgba(255,255,255,0.14)',marginVertical:4},
 switchRow:{flexDirection:'row',alignItems:'center',gap:10,minHeight:52,paddingHorizontal:16,paddingVertical:6},popText:{color:FG,fontSize:15,fontWeight:'600'},popSub:{color:MUTED,fontSize:12,marginTop:2},
 helpRow:{flexDirection:'row',gap:6},bullet:{color:FOCUS_ACCENT,fontSize:15,lineHeight:21,fontWeight:'800'},helpLine:{flex:1,color:FG,fontSize:15,lineHeight:21},
});
