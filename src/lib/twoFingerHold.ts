/**
 * BL-41 ①: 두 손가락으로 0.8초 길게 누르면 "이상해요" 시트를 연다.
 * 앱 맨 바깥 View의 onTouchStart/Move/End/Cancel에서 손가락 위치만 넘겨받아 판정한다.
 * 터치를 가져가지 않는다(onStartShouldSetResponder를 쓰지 않음, Sophie 낮음3): 아래 버튼·스크롤은 그대로 눌린다.
 * 판정만 하는 순수 모듈이라 시계와 타이머를 바꿔 끼워 테스트한다.
 */
export const HOLD_MS=800;
/** 손가락이 이만큼(pt) 넘게 움직이면 스크롤·확대로 보고 취소한다. */
export const HOLD_SLOP=12;

export type TouchPoint={x:number;y:number};
type Timer={set:(fn:()=>void,ms:number)=>unknown;clear:(id:unknown)=>void};
const realTimer:Timer={set:(fn,ms)=>setTimeout(fn,ms),clear:id=>clearTimeout(id as ReturnType<typeof setTimeout>)};

export function createTwoFingerHold(onHold:()=>void,timer:Timer=realTimer,holdMs=HOLD_MS,slop=HOLD_SLOP){
 let pending:unknown=null,origin:TouchPoint[]|null=null,fired=false;
 const cancel=()=>{if(pending!==null)timer.clear(pending);pending=null;origin=null;};
 /** 손가락 수가 바뀔 때마다(놓기 포함) 부른다. 정확히 두 손가락일 때만 잰다. */
 const touches=(points:TouchPoint[])=>{
  if(points.length!==2){cancel();if(points.length===0)fired=false;return;}
  if(origin||fired)return;
  origin=points.map(p=>({...p}));
  pending=timer.set(()=>{pending=null;origin=null;fired=true;onHold();},holdMs);
 };
 /** 손가락이 움직일 때. 한 손가락이라도 slop을 넘으면 취소(스크롤·확대). */
 const move=(points:TouchPoint[])=>{
  if(!origin)return;
  if(points.length!==2){cancel();return;}
  const moved=points.some((p,i)=>Math.hypot(p.x-origin![i].x,p.y-origin![i].y)>slop);
  if(moved)cancel();
 };
 return {touches,move,cancel};
}

/** RN 터치 이벤트 → 손가락 위치 목록. nativeEvent.touches가 없으면(웹 일부) 빈 목록. */
export function pointsOf(event:{nativeEvent?:{touches?:ArrayLike<{pageX:number;pageY:number}>}}):TouchPoint[]{
 const t=event?.nativeEvent?.touches;
 return t?Array.from(t,p=>({x:p.pageX,y:p.pageY})):[];
}
