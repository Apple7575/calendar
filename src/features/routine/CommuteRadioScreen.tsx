import React,{useEffect,useMemo,useSyncExternalStore} from 'react';
import {View} from 'react-native';
import {radioCanStart,radioHomeLine,radioNotes,radioQueue} from '../../lib/commuteRadio';
import {pauseRadio,radioState,resumeRadio,startRadio,stopRadio,subscribeRadio} from '../../lib/commuteRadioPlayer';
import {stopLongRadio} from '../../lib/longRadioPlayer';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {RootScreenProps} from '../../navigation/types';
import {useRoutine} from './RoutineProvider';
import {FeatureBoundary} from './FeatureBoundary';
import {MenuRow} from './experience';
import {Action,CardView,Copy,Link,Notice,Page} from './ui';

/**
 * 통근 라디오 1단계 (BL-77, 결정 #53 A). 오늘 복습 카드의 일본어 녹음만 단어 → 예문으로 이어 튼다.
 * 잠금 화면 버튼은 없다: 앱에서 시작하고, 멈추려면 앱을 연다. 기록·보상에 아무것도 남기지 않는다.
 */
const useRadio=()=>useSyncExternalStore(subscribeRadio,radioState,radioState);

/** 학습 홈 단어 칸의 한 줄. 들을 카드가 없으면 숨는다. 스위치·FeatureBoundary는 부르는 쪽(StudyHomeScreen)이 감싼다. */
export function CommuteRadioHomeLine({onOpen}:{onOpen:()=>void}){
 const {data,dayKey}=useRoutine(),radio=useRadio(),line=radioHomeLine(data,dayKey);
 if(!line&&radio.status==='idle')return null;
 return <MenuRow title={radio.status==='idle'?line!:radio.status==='playing'?'듣는 중 · 통근 라디오':'멈춤 · 통근 라디오'} subtitle="일본어 녹음을 단어 → 예문으로 이어 들어요" icon="headset-outline" onPress={onOpen}/>;
}

/** 화면 없이 도는 부분: 공부 타이머가 집중을 시작하거나 스위치가 꺼지면 라디오를 멈춘다(집중 소리와 겹치지 않게). NextStudyGate 옆에 둔다. */
export function CommuteRadioGuard(){
 const {data}=useRoutine(),on=useFeatureSwitches().commuteRadio,canPlay=radioCanStart(data);
 useEffect(()=>{if(!on||!canPlay)void stopRadio();},[on,canPlay]);
 useEffect(()=>()=>{void stopRadio();},[]); // 로그아웃 등으로 저장이 바뀌면 멈춘다
 return null;
}

export function CommuteRadioScreen(props:RootScreenProps<'CommuteRadio'>){
 const switches=useFeatureSwitches(),close=<Link label="닫기" onPress={()=>props.navigation.goBack()}/>;
 const rest=<Page title="통근 라디오" right={close}><CardView><Copy>통근 라디오를 잠시 쉬어요. 단어장과 복습 기록은 그대로예요.</Copy></CardView></Page>;
 if(!switches.commuteRadio)return rest;
 return <FeatureBoundary name="commute-radio" fallback={rest}><CommuteRadioBody close={close}/></FeatureBoundary>;
}

function CommuteRadioBody({close}:{close:React.ReactNode}){
 const {data,dayKey}=useRoutine(),radio=useRadio();
 const steps=useMemo(()=>radioQueue(data,dayKey),[data,dayKey]),cards=new Set(steps.map(s=>s.noteId)).size,canStart=radioCanStart(data);
 const start=()=>void stopLongRadio().then(()=>startRadio(steps,radioNotes(data,steps))); // 긴 라디오와 한 번에 하나만
 const kind=radio.step?.kind==='sentence'?'예문':'단어';
 return <Page title="통근 라디오" right={close}>
  {!canStart?<Notice tone="warning">공부 타이머가 집중 중이에요. 집중 소리와 겹치지 않게, 집중이 끝나면 들을 수 있어요.</Notice>:null}
  <CardView>
   {radio.status==='idle'
    ?<><Copy muted>오늘 들을 복습 카드</Copy><Copy size={38} weight="800">{cards}장</Copy></>
    :<><Copy muted>{radio.status==='playing'?'듣는 중':'멈춤'} · {radio.card} / {radio.cards}장</Copy><Copy size={30} weight="800">{radio.step?.front??''}</Copy><Copy muted size={13}>{kind}</Copy></>}
  </CardView>
  <View style={{gap:8}}>
   {radio.status==='idle'?<Action label={cards?`듣기 시작 · ${cards}장`:'오늘 들을 복습 카드가 없어요'} icon="play" disabled={!cards||!canStart} onPress={start}/>
    :radio.status==='playing'?<Action label="일시정지" icon="pause" onPress={()=>void pauseRadio()}/>
    :<Action label="이어 듣기" icon="play" disabled={!canStart} onPress={()=>void resumeRadio()}/>}
   {radio.status!=='idle'?<Link muted label="그만 듣기" onPress={()=>void stopRadio()}/>:null}
  </View>
  <Copy muted size={12}>이미 배운 복습 카드의 일본어 녹음만 단어 → 예문 순서로 이어 틀어요. 화면을 꺼도 계속 나고, 멈추려면 앱을 열어 주세요. 듣기는 기록·보상에 들어가지 않아요.</Copy>
 </Page>;
}
