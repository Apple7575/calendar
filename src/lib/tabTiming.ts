/**
 * BL-134: 탭을 누른 뒤 새 탭의 첫 프레임 신호까지 걸린 시간. "이상해요" 복사 글에만 나온다.
 * 최근 8번만 메모리에 두고, 저장하거나 보내지 않는다. 담는 것은 코드에 박힌 탭 이름과 ms뿐이다.
 * 프레임 신호는 JS 쪽 값이라, 네이티브가 실제로 화면에 그린 시각보다 조금 이를 수 있다.
 */
export const TAB_TIMING_LIMIT=8;
const samples:{tab:string;ms:number}[]=[];
let pressed:{tab:string;at:number}|null=null;

export function noteTabPress(tab:string,now=Date.now()){pressed={tab,at:now};}
/** 누른 탭의 첫 프레임이면 한 번만 기록한다. 코드로 옮겨 간 전환(누름 없음)은 세지 않는다. */
export function noteTabShown(tab:string,now=Date.now()){
 if(!pressed||pressed.tab!==tab)return;
 samples.push({tab,ms:Math.max(0,now-pressed.at)});pressed=null;
 if(samples.length>TAB_TIMING_LIMIT)samples.shift();
}
export function recentTabTimings():{tab:string;ms:number}[]{return samples.map(s=>({...s}));}
export function resetTabTimings(){samples.length=0;pressed=null;}
