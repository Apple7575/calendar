/**
 * ⏮ 규칙(애플 뮤직·스포티파이·잠금화면과 같은 방식): 지금 문장을 조금이라도 들었으면 그 문장 처음으로,
 * 막 시작했으면(또는 방금 처음으로 돌아간 뒤 한 번 더 누르면) 이전 문장 처음으로.
 *
 * 기준 2초: 음악 앱은 3초를 쓰지만 라디오 문장은 한 줄짜리 짧은 음성(대개 3~6초)이라 3초면 문장 대부분이
 * 지나가 버린다. 2초면 "다시 듣기"와 "앞 문장으로"를 손가락 감각으로 가를 수 있고, 처음으로 돌아간 직후
 * 다시 누르는 빠른 두 번 누름도 넉넉히 이전 문장으로 간다.
 */
export const RESTART_AFTER_MS=2000;
export type PreviousAction={kind:'restart'|'previous';to:number};

/** elapsedMs: 지금 문장에서 들은 시간(ms). 첫 문장에서는 이전이 없으니 늘 처음부터. */
export function previousAction(elapsedMs:number,index:number):PreviousAction{
 const at=Math.max(0,index);
 if(at===0||elapsedMs>RESTART_AFTER_MS)return {kind:'restart',to:at};
 return {kind:'previous',to:at-1};
}
