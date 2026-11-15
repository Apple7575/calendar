import {recallBonus} from './recallReward';
import {gradeBonusMinutes} from './wordGrade';
import {Day,earned,contentBonus,focusBreakBonus,promiseBonus,reservationBonus,speakingBonus} from './routineModel';
import type {ScreenTimeStatus} from './screenTime';
/**
 * W2-4 (BL-49): "지금 사용 가능 0분" right under minutes just earned says why when Screen Time is not connected yet.
 * The reason is its own small line under it (June: one line on iPhone 13 Pro, centred under +N분).
 */
export const availableLine=(w:{available:number})=>`지금 사용 가능 ${w.available}분`;
export const availableReason=(w:{connected:boolean})=>w.connected?null:'스크린타임을 연결하면 쓸 수 있어요';
export function timeWallet(day:Day,key:string,native:ScreenTimeStatus|null,now=Date.now()){
 const connected=!!native?.supported&&native.authorized&&native.enabled&&!!native.rewardMode;
 const current=connected&&native?.day===key;
 const credited=current?native!.grantedMinutes:0,used=current?native!.consumedMinutes:0,balance=Math.max(0,credited-used);
 const focus=!!native?.focusUntil&&native.focusUntil>now;
 const morning=day.paid.morning>0&&!!native?.morningComplete;
 const paused=!!native?.policyVersion&&native.policyVersion>=2&&!native.usingRewards;
 const priorityBlocked=!!native?.priorityRequired&&!native.priorityComplete;
 const reason=connected&&typeof native?.emergencyUntil==='number'&&native.emergencyUntil>now?'긴급 해제 중':!connected?'제한 앱 연결 전':!current?'오늘 잔액 확인 중':!morning?'아침 루틴을 마치면 사용 가능':native?.sleepLocked?'취침 준비 시간':focus?'집중 시간':balance===0?'사용 시간을 모두 썼어요':paused?'모은 시간 사용 대기':native?.locked?'잠금 상태 확인 중':'지금 사용할 수 있어요';
 // Pausing use shields apps but does not remove the balance that can be resumed.
 const usable=!!current&&morning&&!priorityBlocked&&!native?.sleepLocked&&!focus&&(!native?.locked||paused);
 return {connected,localEarned:earned(day),credited,used,balance,available:usable?balance:0,held:usable?0:balance,pending:Math.max(0,earned(day)-credited-(current?(native!.penaltyMinutes??0)+(native!.debtMinutes??0)+(native!.videoUseMinutes??0):0)),reason:connected&&morning&&priorityBlocked?'1순위 공부를 작게 시작하면 사용 가능':reason,morning,paused};
}

/**
 * 시간 보관함 '오늘의 적립 내역' 줄. 더하기 줄의 합은 늘 earned(day)와 같다(합계와 목록이 어긋나지 않게, 대표님 제보 11/8).
 * 빼기 줄은 폰이 알려 준 오늘 벌점(그만두기·긴급 해제·지키지 못한 약속)과 어제에서 넘어온 빚, 앱 안에서 본 영상 분이다. 표시만 하고 계산은 바꾸지 않는다.
 */
export function walletRows(day:Day,native:ScreenTimeStatus|null):(readonly [string,number])[]{
 return [['아침 루틴',day.paid.morning],['오늘 단어 목표',day.paid.words],['운동',day.paid.gym],['추가 단어',day.bonus?.words??0],['이전 집중 공부',day.bonus?.book??0],['짧은 복습',day.bonus?.quick??0],['하루 순서 보너스',day.bonus?.order??0],['이전 자유 공부',day.bonus?.freeStudy??0],['집중 공부·계획',day.bonus?.handwriting??0],['집중 단계(휴식 때 받은 분)',focusBreakBonus(day)],['지킨 약속',promiseBonus(day)],['말하기',speakingBonus(day)],['콘텐츠 업로드',contentBonus(day)],['예약대로 시작',reservationBonus(day)],['단어 좋음·쉬움',gradeBonusMinutes(day)],['3줄 꺼내기',recallBonus(day)],['오늘 벌점',-(native?.penaltyMinutes??0)],['어제에서 넘어온 부족분',-(native?.debtMinutes??0)],...((native?.videoUseMinutes??0)>0?[['앱 안 영상',-native!.videoUseMinutes!] as const]:[])];
}
