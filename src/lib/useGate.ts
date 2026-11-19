import type AsyncStorageType from '@react-native-async-storage/async-storage';
import type {RoutineData,Word} from './routineModel';

/**
 * BL-55 (lead's decision #49): before the limited apps open, one small act in the app gives a pass of N minutes of use.
 * With reward use on, the apps stay shielded until the pass; when the pass is used up the existing usage events shield
 * them again (modules/routine-screen-time startPass / setUseGate). The balance, penalty and money rules do not change:
 * minutes used during a pass come off the balance exactly as before. The gate itself pays nothing and grades nothing.
 */
/**
 * 11/19 대표님 결정: 빌드 70부터 관문(앱 입장 체크)을 숨긴다. 되돌릴 수 있게 이 상수 하나로 끈다.
 * false면 폰 관문은 늘 꺼짐(UseGateSync가 setUseGate(false)), 설정 줄·입장권 분 카드·홈 '입장 체크하기'·타이머 관문 버튼·
 * 입장 체크 상태 문구가 보이지 않는다. UseGate 화면·네이티브 함수·저장된 값은 그대로 둔다(다시 켤 때 true로).
 */
export const GATE_ENABLED:boolean=false;
export const PASS_MINUTE_CHOICES=[5,10,15,20,30] as const;
/** Proposed default, to be confirmed by the lead in the build check. */
export const DEFAULT_PASS_MINUTES=10;
export const HOLD_SECONDS=10;
export const GATE_WORDS=10;

const KEY='useGate.passMinutes.v1';
const storage=():typeof AsyncStorageType=>{const m=require('@react-native-async-storage/async-storage');return m.default??m;};
let value=DEFAULT_PASS_MINUTES,loaded=false;
const listeners=new Set<(n:number)=>void>();
const valid=(n:unknown):n is number=>typeof n==='number'&&(PASS_MINUTE_CHOICES as readonly number[]).includes(n);
export const passMinutes=()=>value;
export async function loadPassMinutes():Promise<number>{
 if(loaded)return value;
 try{const raw=await storage().getItem(KEY);if(loaded)return value;const n=Number(raw);value=valid(n)?n:DEFAULT_PASS_MINUTES;}catch{if(loaded)return value;value=DEFAULT_PASS_MINUTES;}
 loaded=true;listeners.forEach(f=>f(value));return value;
}
export async function setPassMinutes(n:number){
 if(!valid(n))return;
 value=n;loaded=true;listeners.forEach(f=>f(n));
 try{await storage().setItem(KEY,String(n));}catch{}
}
export function onPassMinutes(f:(n:number)=>void){listeners.add(f);return()=>{listeners.delete(f)}}
export function resetPassMinutesForTest(){value=DEFAULT_PASS_MINUTES;loaded=false;listeners.clear();}

/**
 * The cards the word gate shows: words already studied at least once (so it is a look, not new learning), active and not
 * suspended, in a shuffled order from the seed. Fewer than GATE_WORDS studied: all of them. None: an empty list, and the
 * screen offers only the two-finger hold. Looking at them changes nothing: no grade, no review, no reward.
 */
export function gateWords(data:Pick<RoutineData,'words'>,seed=Date.now(),count=GATE_WORDS):Word[]{
 const pool=(data.words??[]).filter(w=>w.active!==false&&!w.suspended&&(w.card?.reps??0)>0&&!!w.front?.trim());
 let s=Math.abs(Math.floor(seed))%2147483647||1;
 const rand=()=>(s=s*16807%2147483647)/2147483647;
 const shuffled=pool.map(w=>({w,k:rand()})).sort((a,b)=>a.k-b.k).map(x=>x.w);
 return shuffled.slice(0,count);
}

/**
 * What the time-use card shows about the gate. Only when the installed build knows it and the switch is on there.
 * Note (Felix review): if iOS counted use the app never opened, capConsumedToOpenUse lowers consumed and the pass can
 * open again for those few minutes. That gives back minutes that were not really used, so it is left as it is.
 */
export type GateView={active:false}|{active:true;passLeft:number};
/**
 * BL-55 (Felix review): the big timer's time-use button. Rests are when the apps open (decision 2026-11-05), so with the gate
 * on, use on and no pass, the button goes to the gate instead of turning use off; with a pass left it says how much.
 * null: the button stays as it was.
 */
export function gateTimerButton(native:Parameters<typeof gateView>[0],minutes:number,phase?:string,enabled=GATE_ENABLED):{kind:'gate';label:string}|{kind:'left';label:string}|null{
 // 11/19: 관문을 숨긴 빌드에서는 버튼이 예전 그대로(켜기·끄기)다.
 if(!enabled)return null;
 const v=gateView(native);
 // BL-59 (decision #51): a rest earned by study opens without the gate, so during a rest the button stays as it was.
 if(!v.active||phase==='break')return null;
 return v.passLeft>0?{kind:'left',label:`스크린타임 끄기 · 입장권 ${v.passLeft}분 남음`}:{kind:'gate',label:`체크하고 ${minutes}분 열기`};
}
/**
 * BL-59 (decision #51): when the rest earned by study ends, for the phone (0 when there is no running rest). A paused rest
 * sends 0: its end is not known, so the gate stays.
 */
export function restWindowUntil(t:{phase?:string;running?:boolean;endsAt?:number}|undefined,now=Date.now()):number{
 return t?.phase==='break'&&t.running&&typeof t.endsAt==='number'&&Number.isFinite(t.endsAt)&&t.endsAt>now?Math.round(t.endsAt):0;
}
export function gateView(native:{supportsUseGate?:boolean;useGate?:boolean;usingRewards?:boolean;passMinutesLeft?:number}|null|undefined):GateView{
 if(!native?.supportsUseGate||!native.useGate||!native.usingRewards)return {active:false};
 return {active:true,passLeft:Math.max(0,Math.floor(native.passMinutesLeft??0))};
}
