import React,{useState} from 'react';
import {ScrollView} from 'react-native';
import type {FeedbackOverlay} from '../../lib/experienceFeedback';
import {getTheme} from '../../theme/themes';
import {ThemeOverride} from '../../theme/ThemeContext';
import {Action,Copy} from './ui';
import {ExperienceOverlay} from './ExperienceOverlay';

/** Development-only web fixture. It cannot call RoutineProvider, native Screen Time or any ledger operation. */
export function ExperienceFeedbackPreview(){
 const params=typeof window==='undefined'?new URLSearchParams():new URLSearchParams(window.location.search),dark=params.get('dark')==='1';
 const [current,setCurrent]=useState<FeedbackOverlay|null>(null);
 const examples:FeedbackOverlay[]=[
  {key:'preview-start',kind:'focus-start',title:'집중을 시작했어요',result:'지금 할 일 한 가지',detail:'정해 둔 첫 행동부터 시작해요.'},
  {key:'preview-rest',kind:'focus-rest',title:'집중 뒤에 잠깐 쉬어요',result:'기록된 휴식 5분',detail:'이 화면은 미리보기예요. 시간은 적립하지 않아요.'},
  {key:'preview-review',kind:'review-complete',title:'오늘 복습을 마쳤어요',result:'확인한 카드 10장',detail:'보상 0분인 예시예요. 추가 시간을 받았다고 안내하지 않아요.'},
  {key:'preview-penalty',kind:'penalty',receipt:{key:'preview-penalty',source:'focus',reason:'다른 공부로 전환한 안내 예시예요. 실제 차감은 없어요.',minutes:2,won:500,at:'2026-11-11T01:00:00Z',day:'2026-11-11',nativeConfirmed:false}},
 ];
 return <ThemeOverride theme={getTheme(dark?'dark':'routine')}><ScrollView contentContainerStyle={{padding:24,gap:16}}><Copy variant="heading">전체화면 개발 미리보기</Copy><Copy>가짜 UI 자료만 표시해요. 저장·벌점·보상·네이티브 호출은 없어요.</Copy>{examples.map(event=><Action key={event.key} label={event.kind} onPress={()=>setCurrent(event)}/>)}</ScrollView>{current?<ExperienceOverlay event={current} preview onClose={()=>setCurrent(null)} onNext={()=>setCurrent(null)}/>:null}</ThemeOverride>;
}
