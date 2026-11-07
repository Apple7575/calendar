import {earned,getDay,type RoutineData} from './routineModel';
import {priorityGate} from './priorityPlan';

/**
 * BL-08(Mason S2-18 #2·#3): 처음 쓰는 사람을 위한 설명 글. 글만 바꾸고 규칙·보상·잠금·저장은 그대로다.
 * 개념 한 줄은 실제 사용 조건과 같다(timeWallet: 아침 루틴은 늘, priorityGate: 스위치를 켠 날만 첫 공부·필기 사진). Felix 확인 2026-11-07.
 * 390폭에서 한 문장씩 두 줄로 끊어 보이도록 줄바꿈을 넣었다(Paul 조건: 두 줄 이하).
 * 그날 시간이 한 번이라도 쌓이면 보이지 않는다. 새로 저장하는 값은 없다.
 */
export function firstLookConcept(data:RoutineData,dayKey:string):string|null{
 if(earned(getDay(data,dayKey))>0)return null;
 return priorityGate(data,dayKey).required
  ?'공부하면 폰 쓸 시간이 쌓여요.\n아침 루틴·첫 공부·필기 사진을 마치면 쓸 수 있어요.'
  :'공부하면 폰 쓸 시간이 쌓여요.\n아침 루틴을 마치면 쓸 수 있어요.';
}

/** 오늘 탭 위 칩 이름. 화면에 보이는 글자와 VoiceOver가 읽는 이름을 같게 쓴다(Mason #3·#5). */
export const HOME_METRIC_LABELS={streak:'연속 실천',time:'쓸 수 있는 시간',money:'쓸 수 있는 돈'} as const;

/** 첫 공부는 필기 사진 한 장으로 마친다(priorityTaskProgress: 시간 + 사진). 시작 전에 미리 알린다(Mason #2). */
export const PHOTO_STEP_NOTE='끝나면 필기 사진 한 장으로 마쳐요. 공부한 증거예요.';
/** 시작 전 카드용 짧은 판. 좁은 카드에서 단어 중간에 줄이 바뀌지 않게 두 줄로 나눈다. */
export const PHOTO_STEP_CARD='부담 없이 시작해요.\n끝나면 필기 사진 한 장으로 마쳐요.';
