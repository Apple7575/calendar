// 학습 탭 "집중" 칸(대표님 11/16: "이대로 좋아요 · 학습 탭은 입구 한 줄"): 지금 공부 카드 하나와 시작 버튼, "집중 ›" 줄.
// 과목 고르기·계획 쓰기·적어 둔 것·최근 공부는 집중 첫 화면(FocusHome)에 있다. 시작 계산은 그 화면과 같은 useFocusRamp.
import React from 'react';
import {View} from 'react-native';
import {useNavigation} from '@react-navigation/native';
import {NativeStackNavigationProp} from '@react-navigation/native-stack';
import {RootStackParamList} from '../../../navigation/types';
import {SUBJECTS} from '../../../lib/bookStudy';
import {deskPhotoFirstFocusAhead} from '../../../lib/deskPhoto';
import {useRoutine} from '../RoutineProvider';
import {Action,CardView,CharacterPeek,Copy,Notice,Link} from '../ui';
import {MenuRow} from '../experience';
import {useExperienceFeedback} from '../ExperienceFeedbackProvider';
import {FeatureBoundary} from '../FeatureBoundary';
import {DeskPhotoMorningRow} from '../DeskPhoto';
import {PaperRoutineCard} from '../../paperRoutine/PaperRoutineCard';
import {useFocusPick,useFocusRamp} from './useFocusRamp';

export function FocusStudyEntry(){
 const nav=useNavigation<NativeStackNavigationProp<RootStackParamList>>(),{data,ready,dayKey}=useRoutine(),feedback=useExperienceFeedback();
 const ramp=useFocusRamp(),{status,until,active,resting,breakClock,stageReward,busy,error,openTimer}=ramp;
 const pick=useFocusPick(),currentSubject=data.outputDraft?.subject??(data.bookTimer?.phase!=='idle'?data.bookTimer?.subject:undefined);
 const underWay=!!currentSubject&&!status.needsPlan,chosen=underWay?currentSubject!:pick??currentSubject??SUBJECTS[0];
 const title=status.needsPlan?'오늘 공부할 계획 한 줄':resting?(resting.running?'쉬는 중':'휴식 일시정지')+' · '+breakClock:active?'공부 진행 중':until+'분까지 해볼까요?';
 const line=(resting?.subject??chosen)+(status.needsPlan?'':status.plan?.text?' · '+status.plan.text:'');
 return <View>
  {feedback.active?null:<CharacterPeek interactive={false} scene="focus" action="A31" maxSize={status.needsPlan?undefined:480}/>}
  <CardView>
   {status.needsPlan&&deskPhotoFirstFocusAhead(data,dayKey)?<FeatureBoundary name="deskPhotoMorning" fallback={null}><DeskPhotoMorningRow today={dayKey}/></FeatureBoundary>:null}
   <View style={{gap:4}}>
    <Copy size={22} weight="800">{title}</Copy>
    <Copy muted size={14}>{line}</Copy>
   </View>
   {status.needsPlan?<Action label="오늘 계획 쓰기" disabled={!ready} onPress={()=>nav.navigate('FocusHome',{plan:true})}/>
   :resting?<><Action label="쉬는 시간 건너뛰고 공부하기" loading={busy} disabled={!ready||busy} onPress={()=>void ramp.start(chosen)}/><Link label="큰 타이머 보기" onPress={openTimer}/></>
   :active?<Action label="큰 타이머 열기" onPress={openTimer}/>
   :<Action label={until+'분까지 집중 시작 · +'+stageReward+'분'} loading={busy} disabled={!ready||busy||!chosen.trim()} onPress={()=>void ramp.start(chosen)}/>}
   {error?<Notice tone="error">{error}</Notice>:null}
  </CardView>
  <View style={{marginTop:12,gap:12}}>
   <MenuRow title="집중" subtitle="과목 · 계획 · 적어 둔 것 · 최근 공부" icon="timer-outline" onPress={()=>nav.navigate('FocusHome')}/>
   {!active&&!resting?<FeatureBoundary name="paperRoutineMorning" fallback={null}><PaperRoutineCard phase="morning"/></FeatureBoundary>:null}
  </View>
 </View>;
}
