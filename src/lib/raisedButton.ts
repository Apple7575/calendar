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

let shone=new Map<string,string>();
/** 빛 띠는 화면당 하루 한 번. 움직임일 뿐이라 저장하지 않고, 앱을 다시 켜면 그날 한 번 더 지나갈 수 있다. */
export function claimActionShine(screen:string,day:string):boolean{
 if(shone.get(screen)===day)return false;
 shone.set(screen,day);
 return true;
}
export function resetActionShine(){shone=new Map();}
