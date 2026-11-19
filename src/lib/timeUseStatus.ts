import type {ScreenTimeStatus} from './screenTime';
import type {timeWallet} from './timeWallet';
import {GATE_ENABLED} from './useGate';

/** Display only: ON is a setting, the balance is a ledger, and a pass is a separate limit.
 * Never change the native policy or infer an unlock from the switch being ON. */
export function timeUseStatus(wallet:ReturnType<typeof timeWallet>,key:string,native:ScreenTimeStatus|null,now=Date.now(),localPriorityBlocked=false){
 const current=wallet.connected&&native?.day===key,on=!!current&&native?.usingRewards===true;
 const gateActive=GATE_ENABLED&&!!current&&native?.supportsUseGate===true&&native.useGate===true&&on;
 const rawPass=native?.passMinutesLeft;
 const passLeft=gateActive&&typeof rawPass==='number'&&Number.isFinite(rawPass)?Math.min(wallet.balance,Math.max(0,Math.floor(rawPass))):0;
 const focus=typeof native?.focusUntil==='number'&&native.focusUntil>now;
 const priority=localPriorityBlocked||!!native?.priorityRequired&&!native.priorityComplete;
 const gateReady=gateActive&&native?.locked===true&&wallet.balance>0&&wallet.morning&&!native.sleepLocked&&!focus&&!priority;
 const emergency=typeof native?.emergencyUntil==='number'&&native.emergencyUntil>now;
 const access=!wallet.connected?'제한 앱 연결 전':!current?'오늘 기기 상태 확인 중'
  :native?.locked===false&&emergency?'긴급 해제로 제한 앱 열림'
  :wallet.balance===0?native?.locked===false?'잔액 0분 · 기기 잠금 상태 다시 확인':native?.locked===undefined?'잔액 0분 · 기기 잠금 상태 확인 중':'잔액 0분 · 제한 앱 잠김'
  :native?.locked===undefined?'기기 잠금 상태 확인 중'
  :native.locked===false?'제한 앱 열림'
  :!on?'시간 사용 설정 꺼짐 · 제한 앱 잠김'
  :priority?'첫 공부 상태 확인 · 제한 앱 잠김'
  :gateReady&&passLeft===0?'입장 체크 전 · 제한 앱 잠김'
  :wallet.reason+' · 제한 앱 잠김';
 return {on,totalMinutes:wallet.balance,gateActive,passLeft,gateReady,access};
}
