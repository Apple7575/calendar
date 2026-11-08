/**
 * 아침·저녁 루틴 시간 기준 하나(BL-27, BL-19와 같이 쓴다).
 * 대표님 결정 #12: 저녁 루틴은 21시부터. #13: 12시가 지나면 아침 루틴을 맨 앞에 두지 않는다. 하루는 04시에 바뀐다(routineDay).
 * 화면 없는 순수 함수다. 보상·잠금은 계산하지 않는다.
 */
export const ROUTINE_TIMES={dayStart:4,morningUntil:12,eveningFrom:21} as const;

export type RoutineSlot='morning'|'evening';

/** 04~12시는 아침, 21~04시는 저녁, 그 사이는 null(어느 루틴 시간도 아님). */
export function routineSlotAt(now=Date.now()):RoutineSlot|null{
 const h=new Date(now).getHours();
 if(h>=ROUTINE_TIMES.dayStart&&h<ROUTINE_TIMES.morningUntil)return 'morning';
 if(h>=ROUTINE_TIMES.eveningFrom||h<ROUTINE_TIMES.dayStart)return 'evening';
 return null;
}
