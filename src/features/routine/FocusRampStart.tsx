import {useExperienceFeedback} from './ExperienceFeedbackProvider';
import {focusStartScene} from './nonPenaltyScenes';
import React,{useEffect,useState} from 'react';
import {AppState,View,useWindowDimensions} from 'react-native';
import * as Crypto from 'expo-crypto';
import {useIsFocused,useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../navigation/types';
import {SUBJECTS,skipBookBreak,startBookTimer,saveFocusPlan,StudyRewardMode} from '../../lib/bookStudy';
import {bookDisplaySeconds} from '../../lib/bookTimerTime';
import {startOutputStudy} from '../../lib/handwriting';
import {FOCUS_MARKS,FOCUS_STAGE_MINUTES,focusPlanMinutesDue,focusRampStatus} from '../../lib/focusRamp';
import {focusSubject,habitOrderPolicy} from '../../lib/habitOrder';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,CharacterPeek,Choice,Copy,Field,Link,Notice} from './ui';
import {InfoTip} from './InfoTip';
import {rewardChange} from '../../lib/rewardChange';
import {loadFocusQuestions,takeFocusQuestion} from '../../lib/focusQuestions';
import {useNudgeToast} from './NudgeToast';
import {FeatureBoundary} from './FeatureBoundary';
import {ParkingStudyCard} from './FocusParking';
import {DeskPhotoMorningRow} from './DeskPhoto';
import {PaperRoutineCard} from '../paperRoutine/PaperRoutineCard';
import {deskPhotoFirstFocusAhead} from '../../lib/deskPhoto';
const STAGE_MINUTES=FOCUS_MARKS.slice(1).map(s=>s/60);
/** The art fills only the middle of its canvas, so the canvas is oversized and cropped by the panel overlapping its feet. */
const HERO_MAX=480;
/** subjectFromAbove (#UEFVH): the Study tab's subject chips already chose it, so this card does not ask again. Without it the card keeps its own picker (BookStudy, links). */
export function FocusStart({initialSubject,subjectFromAbove,compact=false,secondary=false}:{initialSubject?:string;subjectFromAbove?:string;initialRewardMode?:StudyRewardMode;compact?:boolean;secondary?:boolean}){
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{data,update,readSaved,ready,dayKey}=useRoutine(),{colors:c}=useTheme(),{width}=useWindowDimensions();
 const feedback=useExperienceFeedback();
 const [clock,setClock]=useState(Date.now()),[subject,setSubject]=useState(subjectFromAbove??initialSubject??data.outputDraft?.subject??SUBJECTS[0]),[plan,setPlan]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState('');
 useEffect(()=>{const id=setInterval(()=>setClock(Date.now()),1000);return()=>clearInterval(id)},[]);
 const status=focusRampStatus(data,clock),minutes=status.required/60,until=STAGE_MINUTES[Math.max(0,status.level-1)]??minutes,timer=data.bookTimer,active=timer?.phase==='focus',resting=timer?.phase==='break'?timer:undefined;
 const breakLeft=resting?bookDisplaySeconds(resting,Math.max(clock,Date.now())):0,breakClock=String(Math.floor(breakLeft/60)).padStart(2,'0')+':'+String(breakLeft%60).padStart(2,'0');
 const openTimer=()=>{if(compact)nav.replace('FocusTimer');else nav.navigate('FocusTimer')};
 const focused=useIsFocused(),[question,setQuestion]=useState<{day:string;text:string}|null>(null),asksPlan=focused&&ready&&!secondary&&status.needsPlan;
 /** Only when the plan form is on screen, so a tab left open behind another screen cannot use up the day's question. */
 useEffect(()=>{if(!asksPlan||question?.day===dayKey)return;let live=true;void loadFocusQuestions().then(()=>{if(!live||AppState.currentState!=='active')return;const text=takeFocusQuestion('plan',dayKey);if(text)setQuestion({day:dayKey,text})});return()=>{live=false}},[asksPlan,dayKey,question?.day]);
 useNudgeToast({day:dayKey,text:question?.day===dayKey?question.text:null,enabled:asksPlan});
 useEffect(()=>{if(!status.needsPlan&&data.outputDraft)setSubject(data.outputDraft.subject)},[status.needsPlan,data.outputDraft?.id,data.outputDraft?.subject]);
 // Same rule as above: a study under way keeps its saved subject; otherwise the subject chosen above is the one used.
 useEffect(()=>{if(subjectFromAbove!==undefined&&(status.needsPlan||!data.outputDraft))setSubject(subjectFromAbove)},[subjectFromAbove,status.needsPlan,!!data.outputDraft]);
 const asksSubject=subjectFromAbove===undefined;
 const subjects=[...new Set([...SUBJECTS,...habitOrderPolicy(data).sequence.map(focusSubject).filter((s):s is string=>!!s)])];
 const submit=async()=>{if(busy)return;setBusy(true);setError('');try{const id=Crypto.randomUUID();let result:ReturnType<typeof rewardChange>|undefined;await update(s=>{const next=saveFocusPlan(s,id,subject,plan);result=rewardChange(s,next,dayKey);return next});setPlan('');if(result&&result.minutes>0)nav.navigate('EarnedReward',{id,kind:'plan',quantity:1,...result});}catch(e){setError(e instanceof Error?e.message:'계획을 저장하지 못했어요.')}finally{setBusy(false)}};
 const start=async()=>{if(busy)return;setBusy(true);setError('');const breakId=resting?.id;let before:typeof data.bookTimer,startedId:string|undefined;try{await update(s=>{before=s.bookTimer;if(breakId)return skipBookBreak(s,breakId,Crypto.randomUUID());const current=focusRampStatus(s);if(current.needsPlan)throw new Error('계획 한 줄부터 다시 시작해 주세요.');const next=startOutputStudy(s,Crypto.randomUUID(),subject);const started=startBookTimer(next,Crypto.randomUUID(),next.outputDraft!.subject,Date.now(),current.required,'output');startedId=started.bookTimer?.id;return started});openTimer();if(startedId){const saved=readSaved();if(saved.bookTimer?.id===startedId){const scene=focusStartScene(before,saved.bookTimer,focusRampStatus(saved).plan?.text??'');if(scene)feedback.show({...scene,next:{label:'타이머로 가기',onPress:feedback.dismiss}});}}}catch(e){setError(e instanceof Error?e.message:'집중을 시작하지 못했어요.')}finally{setBusy(false)}};
 if(secondary)return <View style={{gap:8}}><Action secondary label={'이어서 '+minutes+'분 더 공부하기'} loading={busy} disabled={!ready||busy} onPress={()=>void start()}/>{error?<Notice tone="error">{error}</Notice>:null}</View>;
 const title=status.needsPlan?'오늘 공부할 계획 한 줄':resting?(resting.running?'쉬는 중':'휴식 일시정지')+' · '+breakClock:active?'공부 진행 중':until+'분까지 해볼까요?';
 return <View>
  {feedback.active?null:<CharacterPeek interactive={false} scene="focus" action="A31" maxSize={status.needsPlan?undefined:HERO_MAX}/>}
  <CardView>
   {status.needsPlan&&deskPhotoFirstFocusAhead(data,dayKey)?<FeatureBoundary name="deskPhotoMorning" fallback={null}><DeskPhotoMorningRow today={dayKey}/></FeatureBoundary>:null}
   <View style={{gap:4}}><View style={{flexDirection:'row',alignItems:'flex-start',gap:4}}><View style={{flex:1}}><Copy size={25} weight="800">{title}</Copy></View><InfoTip label="집중 단계 도움말" text={status.needsPlan?['다음은 2분 공부예요. 사진을 확인하면 계획 1분과 단계 1분을 함께 받아요.',...(status.expired?[]:['집중 공부를 2시간 쉬면 계획부터 다시 시작해요.']),...(data.outputDraft?[]:['필기 돈 보상은 100자당 500원이에요.'])]:resting?['쉬는 시간은 공부 시간에 포함되지 않아요.','지금까지 공부한 시간과 필기는 그대로예요.']:['25분을 채우면 다시 2분부터 시작해요.','집중 공부를 2시간 쉬면 계획부터 다시 시작해요.',...(data.outputDraft?[]:['필기 돈 보상은 100자당 500원이에요.'])]}/></View>
    {status.expired?<Copy muted size={14}>집중 공부를 2시간 쉬었네요. 부담 없이 계획부터 다시 시작해요. 기록과 받은 보상은 남아 있어요.</Copy>:null}
    {!status.needsPlan?<Copy muted size={14}>{resting?.subject??subject}{status.plan?.text?' · '+status.plan.text:''}</Copy>:null}
   </View>
   {asksSubject&&!status.needsPlan&&!data.outputDraft&&!resting?<Field label="공부 주제" value={subject} onChangeText={setSubject} maxLength={80} placeholder="공부 주제"/>:null}
   {status.needsPlan?<>
    {asksSubject?<><Field label="공부 주제" value={subject} onChangeText={setSubject} maxLength={80} placeholder="공부 주제"/>
    <View style={{flexDirection:'row',gap:6,flexWrap:'wrap'}}>{subjects.map(s=><Choice key={s} label={s} selected={subject===s} onPress={()=>setSubject(s)}/>)}</View></>:null}
    <Field label="오늘 공부 계획" multiline value={plan} onChangeText={setPlan} maxLength={2000} placeholder="예: 기출 1번을 읽고 풀이의 첫 줄 써보기"/>
    <Action label="계획 저장" loading={busy} disabled={!ready||busy||!subject.trim()||!plan.trim()} onPress={()=>void submit()}/>
   </>:resting?<>
    <Action label="쉬는 시간 건너뛰고 공부하기" loading={busy} disabled={!ready||busy} onPress={()=>void start()}/>
    <Link label="큰 타이머 보기" onPress={openTimer}/>
   </>:<>
    {active?<Action label="큰 타이머 열기" onPress={openTimer}/>:<Action label={until+'분까지 집중 시작'} loading={busy} disabled={!ready||busy||!subject.trim()} onPress={()=>void start()}/>}
    <View accessibilityLabel={'집중 단계 '+status.level+'/5, 이번 단계 '+minutes+'분'} style={{flexDirection:'row',gap:6}}>{STAGE_MINUTES.map((m,i)=><View key={m} style={{flex:1,gap:5}}><View style={{height:5,borderRadius:3,backgroundColor:i<status.level?c.primary:c.border}}/><Copy size={12} muted={i!==status.level-1} weight={i===status.level-1?'700':'500'}>{m}분</Copy></View>)}</View>
    <Copy muted size={13}>{STAGE_MINUTES[Math.max(0,status.level-1)]}분까지 채우고 휴식을 누르면 +{(FOCUS_STAGE_MINUTES[status.level]??0)+focusPlanMinutesDue(data)}분</Copy>
   </>}
   {error?<Notice tone="error">{error}</Notice>:null}
  </CardView>
  {!compact&&!active&&!resting?<View style={{marginTop:12}}><FeatureBoundary name="paperRoutineMorning" fallback={null}><PaperRoutineCard phase="morning"/></FeatureBoundary><FeatureBoundary name="focusParkingCard" fallback={null}><ParkingStudyCard/></FeatureBoundary></View>:null}
 </View>;
}
