import type {MorningStep} from './routineModel';
import type {ScreenTimeStatus,WashRefusal,WashStartResult} from './screenTime';

/**
 * 씻기 중 유튜브 (11/19, lead's design A). While the evening wash step runs, only the apps picked for washing open, for up to
 * 20 minutes, once per routine day (04:00 boundary), free of the balance. The phone enforces the cap and the once-a-day
 * rule; these helpers decide when the screen asks and what it says.
 */
export const WASH_MAX_MINUTES=20;

/**
 * The wash step: the suggested evening step ('wash-night'), or any evening step the lead titled with 씻기·샤워·목욕
 * (own routines keep their own ids). Morning steps never open anything.
 */
export function isWashStep(slot:'morning'|'evening',step:Pick<MorningStep,'id'|'title'>|null|undefined):boolean{
 if(slot!=='evening'||!step)return false;
 return step.id==='wash-night'||/씻|샤워|목욕/.test(step.title??'');
}

/** The window asked for: the step timer's minutes left, rounded up, at most 20. 0 when the timer has run out. */
export function washWindowMinutes(secondsLeft:number):number{
 if(!Number.isFinite(secondsLeft)||secondsLeft<=0)return 0;
 return Math.min(WASH_MAX_MINUTES,Math.max(1,Math.ceil(secondsLeft/60)));
}

/** True when the phone says today's (routine day's) window is already used. */
export function washUsedToday(status:Pick<ScreenTimeStatus,'day'|'washUsedToday'>|null|undefined,dayKey:string):boolean{
 return !!status?.washUsedToday&&status.day===dayKey;
}

const REFUSED:Record<WashRefusal,string>={
 used:'씻는 동안 유튜브 · 오늘 이미 썼어요',
 focus:'공부 중이에요 · 유튜브는 잠겨 있어요',
 notConfigured:'씻는 동안 유튜브를 보려면 허용할 앱을 먼저 골라 주세요',
 notConnected:'스크린타임을 연결하면 씻는 동안 유튜브를 볼 수 있어요',
 unsupported:'새 아이폰 빌드에서 씻는 동안 유튜브를 볼 수 있어요',
 invalid:'유튜브를 열지 못했어요',
 failed:'유튜브를 열지 못했어요',
};

/** The small line on the wash step. */
export function washLine(result:WashStartResult,now=Date.now()):string{
 if(!result.ok)return REFUSED[result.reason];
 const left=result.until-now;
 if(left<=0)return '씻는 시간이 끝나 유튜브를 다시 잠갔어요';
 return `유튜브가 ${Math.max(1,Math.ceil(left/60000))}분 열려 있어요 · 시간은 차감되지 않아요`;
}
