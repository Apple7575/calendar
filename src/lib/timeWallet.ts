import {recallBonus} from './recallReward';
import {gradeBonusMinutes} from './wordGrade';
import {Day,earned,contentBonus,focusBreakBonus,japaneseRecitationBonus,promiseBonus,reservationBonus,speakingBonus} from './routineModel';
import {pushupMinutes} from './pushupReward';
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
 return {connected,current,localEarned:earned(day),credited,used,balance,available:usable?balance:0,held:usable?0:balance,pending:Math.max(0,earned(day)-credited-(current?(native!.penaltyMinutes??0)+(native!.debtMinutes??0)+(native!.videoUseMinutes??0):0)),reason:connected&&morning&&priorityBlocked?'1순위 공부를 작게 시작하면 사용 가능':reason,morning,paused};
}

/**
 * #CUZRL(11/19): 폰은 반영 = max(0, 보낸 보상 − 벌점 − 넘어온 빚 − 앱 안 영상), 잔액 = max(0, 반영 − 쓴 시간)으로 센다
 * (ScreenTimeStorage.netGranted). 시간을 쓴 뒤 벌점이 들어오거나, 벌점이 모은 시간보다 크면 잔액 0분 아래에 보이지 않는
 * 부족분이 생기고, 새 보상은 그 부족분을 먼저 채운다. 규칙은 바꾸지 않고 그 부족분을 화면에 쉬운 말로 보여 준다.
 */
export function walletShortfall(w:{current?:boolean;credited:number;used:number;balance:number;localEarned:number},native:ScreenTimeStatus|null){
 const cut=w.current?(native?.penaltyMinutes??0)+(native?.debtMinutes??0)+(native?.videoUseMinutes??0):0;
 const overUse=Math.max(0,w.used-w.credited);
 // 반영이 0분이면 폰이 max(0, …)으로 잘라낸 벌점 몫도 새 보상이 먼저 채운다. 폰의 보상 합은 앱 적립 합으로 어림한다.
 const overCut=w.current&&w.credited===0?Math.max(0,cut-w.localEarned):0;
 const minutes=overUse+overCut;
 const formula=overUse>0?`오늘 반영 ${w.credited}분 − 실제 사용 ${w.used}분 = 부족 ${overUse}분 (잔액 ${w.balance}분)`:`오늘 반영 ${w.credited}분 − 실제 사용 ${w.used}분 = 잔액 ${w.balance}분`;
 if(!minutes)return {minutes,lines:[] as string[],hero:null,formula};
 const lines=[
  ...(overUse>0?[`쓴 시간 ${w.used}분이 오늘 반영된 ${w.credited}분보다 ${overUse}분 많아요.`,cut>0?`시간을 쓴 뒤에 벌점·넘어온 부족분·앱 안 영상 ${cut}분이 빠져서 생긴 차이예요.`:'폰이 쓴 시간을 늦게 알려 주면 이렇게 될 수 있어요.']:[]),
  ...(overCut>0?[`벌점·넘어온 부족분·앱 안 영상 ${cut}분이 모은 ${w.localEarned}분보다 많아서 오늘 반영된 시간이 0분이에요.`]:[]),
  `새로 모은 시간은 이 ${minutes}분을 먼저 채운 뒤에 잔액으로 쌓여요.`,
 ];
 return {minutes,lines,hero:`새로 모은 시간이 부족분 ${minutes}분을 먼저 채우고 있어요`,formula};
}

/**
 * 시간 보관함 '오늘의 적립 내역' 줄. 더하기 줄의 합은 늘 earned(day)와 같다(합계와 목록이 어긋나지 않게, 대표님 제보 11/8).
 * 빼기 줄은 폰이 알려 준 오늘 벌점(그만두기·긴급 해제·지키지 못한 약속)과 어제에서 넘어온 빚, 앱 안에서 본 영상 분이다. 표시만 하고 계산은 바꾸지 않는다.
 */
export function walletRows(day:Day,native:ScreenTimeStatus|null):(readonly [string,number])[]{
 return [['아침 루틴',day.paid.morning],['오늘 단어 목표',day.paid.words],['운동',day.paid.gym],['카메라 푸쉬업',pushupMinutes(day)],['추가 단어',day.bonus?.words??0],['이전 집중 공부',day.bonus?.book??0],['짧은 복습',day.bonus?.quick??0],['하루 순서 보너스',day.bonus?.order??0],['이전 자유 공부',day.bonus?.freeStudy??0],['집중 공부·계획',day.bonus?.handwriting??0],['집중 단계(휴식 때 받은 분)',focusBreakBonus(day)],['지킨 약속',promiseBonus(day)],['말하기',speakingBonus(day)],['콘텐츠 업로드',contentBonus(day)],['예약대로 시작',reservationBonus(day)],['단어 좋음·쉬움',gradeBonusMinutes(day)],['3줄 꺼내기',recallBonus(day)],['일본어 5줄 암송',japaneseRecitationBonus(day)],['오늘 벌점',-(native?.penaltyMinutes??0)],['어제에서 넘어온 부족분',-(native?.debtMinutes??0)],...((native?.videoUseMinutes??0)>0?[['앱 안 영상',-native!.videoUseMinutes!] as const]:[])];
}
