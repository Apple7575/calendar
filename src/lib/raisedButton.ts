import AsyncStorage from '@react-native-async-storage/async-storage';
/** BL-106 입체 버튼의 규칙. 전체 높이는 control 그대로이고 두께만큼 윗면을 줄인다. docs/design-system.md 참고. */
export const RAISED_DEPTH={large:6,compact:5} as const;
const MIN_DOWN_MS=70;

/** 누를 수 없는 버튼은 두께가 없다. */
export function raisedDepth(compact:boolean,inactive:boolean):number{
 return inactive?0:compact?RAISED_DEPTH.compact:RAISED_DEPTH.large;
}
/** 아주 짧게 눌러도 내려간 모습이 보이도록 복귀를 늦춘다. */
export function pressReleaseDelay(elapsedMs:number):number{
 return Math.max(0,MIN_DOWN_MS-elapsedMs);
}
/** 동작 줄이기면 윗면이 내려가는 대신 두께 색으로 바뀐다. */
export function raisedFaceColor(fill:string,edge:string,pressed:boolean,reduced:boolean,depth:number):string{
 return pressed&&reduced&&depth>0?edge:fill;
}
export function shineAlpha(theme:{isDark:boolean;name:string}):number{
 return !theme.isDark?.42:theme.name==='밤'?.6:.72;
}

const SHINE_KEY='routine.actionShine.v1';
let shone:Promise<Record<string,string>>|null=null;
function loadShone(){
 return shone??(shone=AsyncStorage.getItem(SHINE_KEY).then(raw=>{
  try{const value=raw?JSON.parse(raw):{};return value&&typeof value==='object'?value:{};}catch{return {};}
 }));
}
/** 빛 띠는 화면당 앱의 하루 한 번. 표시 전용 기록이라 보상·잠금·백업과 상관없다. 기록을 읽지 못하면 지나가지 않는다. */
export async function claimActionShine(screen:string,day:string):Promise<boolean>{
 let seen:Record<string,string>;
 try{seen=await loadShone();}catch{shone=null;return false;}
 if(seen[screen]===day)return false;
 seen[screen]=day;
 AsyncStorage.setItem(SHINE_KEY,JSON.stringify(seen)).catch(()=>{});
 return true;
}
export function resetActionShine(){shone=null;}
