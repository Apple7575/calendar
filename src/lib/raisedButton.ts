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
/** 빛 띠의 다섯 색과 자리(Diana BL-129). 다크·밤은 흰 빛 양옆을 어두운 초록으로 깔아 연두 버튼 위에서 보이게 한다. 양 끝은 옆색의 알파 0이라 가장자리가 뿌옇게 뜨지 않는다. */
export function sheenColors(theme:{isDark:boolean;name:string}){
 const [light,side,clear]=!theme.isDark?['rgba(255,255,255,.72)','rgba(255,255,255,.16)','rgba(255,255,255,0)'] as const:theme.name==='밤'?['rgba(255,255,255,.95)','rgba(58,78,24,.34)','rgba(58,78,24,0)'] as const:['rgba(255,255,255,1)','rgba(72,112,24,.34)','rgba(72,112,24,0)'] as const;
 return [clear,side,light,side,clear] as const;
}
export const SHEEN_LOCATIONS=[0,.22,.5,.78,1] as const;
/** 저절로 눌릴 때의 깊이. 두께의 2/3이라 사람이 누를 때(6·5)보다 살짝 내려간다(4·3). */
export const nudgeDepth=(depth:number)=>Math.round(depth*2/3);

/**
 * BL-129: 화면의 다음 행동 버튼 하나가 3초마다 저절로 두 번 눌렸다가 빛이 한 번 지나간다. 표시 전용이고 저장하는 것은 없다.
 * 진동은 넣지 않는다. 멈추는 조건: 손가락·스크롤(잠시 뒤 다시 시작), 시트, 화면 이탈, 앱 뒤로 감, 동작 줄이기.
 */
export const NUDGE={firstMs:500,cycleMs:3000,downMs:80,upMs:150,gapMs:70,sheenMs:720,quietMs:1200,recheckMs:400} as const;
let quietUntil=0,blocks=0;
const holdListeners=new Set<()=>void>();
const notifyHold=()=>holdListeners.forEach(fn=>fn());
/** 손가락이 닿았거나 스크롤 중: 지금 움직임을 멈추고 조용해질 때까지 기다린다. */
export function holdButtonNudge(now=Date.now()){quietUntil=now+NUDGE.quietMs;notifyHold();}
/** 시트나 눌린 버튼처럼 끝이 있는 동안 막는다. 돌려준 함수를 부르면 풀린다. */
export function blockButtonNudge():()=>void{
 blocks++;notifyHold();let open=true;
 return ()=>{if(open){open=false;blocks--;}};
}
/** 움직여도 될 때까지 남은 시간. 막혀 있으면 Infinity, 지금 되면 0. */
export function nudgeWait(now=Date.now()):number{return blocks>0?Infinity:Math.max(0,quietUntil-now);}
export function subscribeNudgeHold(fn:()=>void){holdListeners.add(fn);return ()=>{holdListeners.delete(fn);};}
/** 집중 타이머가 돌거나 단계 끝을 기다리는 중에는 버튼을 움직이지 않는다. */
export function timerKeepsButtonsStill(timer?:{phase:string;awaitingChoice?:boolean}|null):boolean{return !!timer&&(timer.phase!=='idle'||timer.awaitingChoice===true);}
export function resetButtonNudge(){quietUntil=0;blocks=0;holdListeners.clear();}
