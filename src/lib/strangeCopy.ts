import {tabPerformanceLines} from './tabPerformance';
import {Dimensions,Keyboard,Platform} from 'react-native';
import type {ScreenTimeStatus} from './screenTime';
import {buildStrangeReport,recentStrangeErrors,type StrangeDevice} from './strangeReport';
import {currentTrailPlace,recentTrail} from './trail';

/**
 * "이상해요" 복사 (BL-31). 누를 때만 무거운 부품(자동 확인·클립보드)을 불러서, 타이머 메뉴처럼 가벼워야 하는 화면도 이 파일만 가져다 쓴다.
 * routine: 기록 상태(RoutineProvider 값). 모르는 곳(타이머 메뉴, Provider 바깥)에서는 null이고, 그때는 "기록 불러오기" 줄을 빼고 복사한다.
 * 보내지 않는다. 클립보드에 넣기만 한다.
 */
export type StrangeRoutine={native:ScreenTimeStatus|null;ready:boolean;error:string|null};

/** 방향·키보드·소리. 어느 하나가 실패해도 복사는 된다. */
export function strangeDevice():StrangeDevice{
 let orientation:StrangeDevice['orientation']='세로',keyboard=false,sound='없음';
 try{const w=Dimensions.get('window');orientation=w.width>w.height?'가로':'세로';}catch{/* 모르면 세로 */}
 try{keyboard=!!Keyboard.isVisible?.();}catch{/* 모르면 닫힘 */}
 try{
  const playing:string[]=[];
  if((require('./focusNoisePlayer') as typeof import('./focusNoisePlayer')).focusNoiseState().playing)playing.push('집중 소리');
  if((require('./commuteRadioPlayer') as typeof import('./commuteRadioPlayer')).radioState().status==='playing')playing.push('라디오');
  if((require('./longRadioPlayer') as typeof import('./longRadioPlayer')).longRadioState().status==='playing')playing.push('긴 라디오');
  if(playing.length)sound=playing.join('·')+' 재생 중';
 }catch{sound='알 수 없음';}
 return {orientation,keyboard,sound};
}

/** place: 이상해요 창을 열기 직전의 "화면 > 보기 > 창". 없으면 지금 값을 읽는다. */
export function strangeReportText(where:string,routine:StrangeRoutine|null,now=new Date(),place?:string|null):string{
 const {latestBuild}=require('./buildChecklist') as typeof import('./buildChecklist');
 const {evaluateSelfCheck}=require('./selfCheck') as typeof import('./selfCheck');
 const {collectSelfCheckProbe}=require('./selfCheckProbe') as typeof import('./selfCheckProbe');
 const checklistBuild=latestBuild();
 const probe=collectSelfCheckProbe({checklistBuild,native:routine?.native??null,ready:routine?.ready??false,error:routine?.error??null});
 const selfCheck=evaluateSelfCheck(probe).filter(r=>routine||r.id!=='records');
 const report=buildStrangeReport({now,where,installedBuild:probe.installedBuild,checklistBuild,platform:Platform.OS,osVersion:Platform.Version??null,
  screen:place??currentTrailPlace(),trail:recentTrail(),selfCheck,errors:recentStrangeErrors(),device:strangeDevice()});
 return [report,...tabPerformanceLines()].join('\n');
}

export const STRANGE_COPIED='지금 상황을 복사했어요. 개인 기록(일기·사진·금액·입력 글)은 담지 않았어요. PM에게 붙여 넣고, 무엇이 이상했는지 한 줄 적어 주세요.';
export const STRANGE_FAILED='복사하지 못했어요. 다시 눌러 주세요.';

/** 복사에 성공하면 true. 글 만들기나 클립보드가 실패해도 던지지 않는다. */
export async function copyStrangeReport(where:string,routine:StrangeRoutine|null):Promise<boolean>{
 try{
  const Clipboard=require('expo-clipboard') as typeof import('expo-clipboard');
  await Clipboard.setStringAsync(strangeReportText(where,routine));
  return true;
 }catch{return false;}
}
