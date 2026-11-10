import React,{useEffect,useMemo,useState,useSyncExternalStore} from 'react';
import {Pressable,Text,View} from 'react-native';
import {radioCanStart} from '../../lib/commuteRadio';
import {stopRadio} from '../../lib/commuteRadioPlayer';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {longRadioHomeLine,longRadioPlace,longRadioPrograms,previewWords,type LongProgram} from '../../lib/longRadio';
import {fakeLongResolver,longRadioState,pauseLongRadio,realLongResolver,resumeLongRadio,seekLongRadio,startLongRadio,stopLongRadio,subscribeLongRadio} from '../../lib/longRadioPlayer';
import {LONG_RADIO_FAKE} from '../../lib/longRadio';
import {RootScreenProps} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {useRoutine} from './RoutineProvider';
import {FeatureBoundary} from './FeatureBoundary';
import {MenuRow} from './experience';
import {Action,CardView,Copy,Link,Notice,Page} from './ui';

/**
 * 일본어 긴 라디오 (BL-124). 문장별 음성을 이어 듣는다: 듣기 전 어려운 단어 예습 → 듣기(글은 보고 싶을 때만)
 * → 지금 문장 표시, 문장을 누르면 그 자리부터. 화면을 꺼도 계속 난다. 기록·보상에 아무것도 남기지 않는다.
 */
const useLong=()=>useSyncExternalStore(subscribeLongRadio,longRadioState,longRadioState);
const resolver=LONG_RADIO_FAKE?fakeLongResolver:realLongResolver;
const firstProgram=():LongProgram|null=>longRadioPrograms()[0]??null;

/** 학습 홈 한 줄. 프로그램이 없으면 숨는다. 스위치·FeatureBoundary는 부르는 쪽이 감싼다. */
export function LongRadioHomeLine({onOpen}:{onOpen:()=>void}){
 const radio=useLong(),line=longRadioHomeLine(firstProgram());
 if(!line)return null;
 return <MenuRow title={radio.status==='idle'?line:radio.status==='playing'?'듣는 중 · 긴 라디오':'멈춤 · 긴 라디오'} subtitle="문장별 음성을 이어 듣고, 듣기 전에 어려운 단어를 봐요" icon="radio-outline" onPress={onOpen}/>;
}

/** 화면 없이 도는 부분: 스위치가 꺼지거나 공부 타이머가 집중을 시작하면 멈춘다(집중 소리와 겹치지 않게). */
export function LongRadioGuard(){
 const {data}=useRoutine(),on=useFeatureSwitches().longRadio,canPlay=radioCanStart(data);
 useEffect(()=>{if(!on||!canPlay)void stopLongRadio();},[on,canPlay]);
 useEffect(()=>()=>{void stopLongRadio();},[]);
 return null;
}

export function LongRadioScreen(props:RootScreenProps<'LongRadio'>){
 const switches=useFeatureSwitches(),close=<Link label="닫기" onPress={()=>props.navigation.goBack()}/>;
 const rest=<Page title="긴 라디오" right={close}><CardView><Copy>긴 라디오를 잠시 쉬어요. 단어장과 복습 기록은 그대로예요.</Copy></CardView></Page>;
 if(!switches.longRadio)return rest;
 return <FeatureBoundary name="long-radio" fallback={rest}><LongRadioBody close={close}/></FeatureBoundary>;
}

function LongRadioBody({close}:{close:React.ReactNode}){
 const {data}=useRoutine(),radio=useLong(),{colors:c}=useTheme(),program=firstProgram(),[showText,setShowText]=useState(false),[showKo,setShowKo]=useState(false);
 const words=useMemo(()=>program?previewWords(data,program):[],[data,program]),canStart=radioCanStart(data);
 if(!program)return <Page title="긴 라디오" right={close}><CardView><Copy>아직 들을 긴 글이 없어요.</Copy></CardView></Page>;
 const on=radio.status!=='idle',{place,total}=longRadioPlace(program.sentences.length,radio.index);
 const start=async(from:number)=>{await stopRadio();await startLongRadio(program.sentences,resolver,from);}; // 통근 라디오와 한 번에 하나만
 const tap=(i:number)=>{if(!canStart)return;if(on)void seekLongRadio(i);else void start(i);};
 return <Page title="긴 라디오" right={close}>
  {LONG_RADIO_FAKE?<Notice tone="warning">시험용 가짜 소리예요. 진짜 음성이 오면 바뀌어요.</Notice>:null}
  {radio.stalled?<Notice tone="warning">소리가 끊겨서 멈췄어요(전화·알람 뒤일 수 있어요). 이어 듣기를 누르면 이 문장부터 다시 들려요.</Notice>:null}
  {radio.keepFailed?<Notice tone="warning">화면을 끄면 소리가 끊길 수 있어요. 화면을 켜 둔 채 들어 주세요.</Notice>:null}
  {!canStart?<Notice tone="warning">공부 타이머가 집중 중이에요. 집중이 끝나면 들을 수 있어요.</Notice>:null}
  <CardView>
   <Copy muted>{program.title}</Copy>
   {on?<Copy size={26} weight="800">{radio.status==='playing'?'듣는 중':'멈춤'} · {place} / {total}문장</Copy>:<Copy size={26} weight="800">{total}문장</Copy>}
  </CardView>
  {words.length&&!on?<CardView>
   <Copy muted>듣기 전에 볼 단어 · {words.length}개</Copy>
   {words.map(w=><View key={w.word} accessibilityLabel={`예습 단어 ${w.word}`} style={{flexDirection:'row',justifyContent:'space-between',gap:8}}>
    <Text style={{color:c.text,fontSize:17,fontWeight:'700',flexShrink:1}}>{w.word} <Text style={{fontWeight:'400',fontSize:13}}>{w.reading}</Text></Text>
    <Text style={{color:c.text,fontSize:14,flexShrink:1,textAlign:'right'}}>{w.meaning} · {w.why==='weak'?'자주 틀려요':'아직 안 배웠어요'}</Text>
   </View>)}
  </CardView>:null}
  <View style={{gap:8}}>
   {!on?<Action label="처음부터 듣기" icon="play" disabled={!canStart||!total} onPress={()=>void start(0)}/>
    :radio.status==='playing'?<Action label="일시정지" icon="pause" onPress={()=>void pauseLongRadio()}/>
    :<Action label="이어 듣기" icon="play" disabled={!canStart} onPress={()=>void resumeLongRadio()}/>}
   {on?<Link muted label="그만 듣기" onPress={()=>void stopLongRadio()}/>:null}
   <Link label={showText?'글 숨기기':'글 보기'} onPress={()=>setShowText(v=>!v)}/>
   {showText?<Link muted label={showKo?'한국어 숨기기':'한국어 보기'} onPress={()=>setShowKo(v=>!v)}/>:null}
  </View>
  <View style={{gap:6}}>
   {program.sentences.map((s,i)=>{
    const now=on&&i===radio.index;
    return <Pressable key={String(s.id)} accessibilityRole="button" accessibilityLabel={`${i+1}번째 문장부터 듣기`} accessibilityState={{selected:now}} onPress={()=>tap(i)}
     style={{padding:12,borderRadius:10,borderWidth:1,borderColor:now?c.primary:c.border,backgroundColor:now?c.primarySoft:'transparent'}}>
     <Text style={{color:c.text,fontSize:showText?17:14,fontWeight:now?'800':'400'}}>{showText?s.ja:`문장 ${i+1}`}</Text>
     {showText&&showKo&&s.reading?<Text style={{color:c.text,fontSize:12,opacity:0.6,marginTop:2}}>{s.reading}</Text>:null}
     {showText&&showKo&&s.ko?<Text style={{color:c.text,fontSize:13,opacity:0.7,marginTop:4}}>{s.ko}</Text>:null}
    </Pressable>;
   })}
  </View>
  <Copy muted size={12}>문장을 누르면 그 자리부터 들어요. 화면을 꺼도 계속 나고, 멈추려면 앱을 열어 주세요. 듣기는 기록·보상에 들어가지 않아요.</Copy>
 </Page>;
}
