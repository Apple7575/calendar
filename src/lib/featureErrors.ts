/**
 * 잡은 오류를 넘기는 곳 (BL-25). 칸막이·전역 처리기는 noteFeatureError만 부르고, 어디에 남길지는 모른다.
 * - reporter: 기본은 콘솔 경고. 오류 기록(errorReport)이 켜지면 setFeatureErrorReporter로 바꿔 끼운다.
 * - listener: 더 듣고 싶은 곳(Ethan BL-31 "이상해요")은 addFeatureErrorListener로 붙는다.
 * - recentFeatureErrors(): 최근 3개 {area, kind, at}만. 메시지 원문은 남기지 않는다.
 * 넘기다가 실패해도 화면 쪽으로 다시 던지지 않는다.
 */
export type FeatureErrorKind='render'|'handler'|'promise'|'unclean_exit';
export type FeatureErrorReporter=(area:string,error:unknown,kind:FeatureErrorKind)=>void;
export type RecentFeatureError={area:string;kind:FeatureErrorKind;at:number};
const warn:FeatureErrorReporter=(area,error)=>{console.warn('[feature:'+area+'] 이 칸만 쉬어요',error);};
let reporter:FeatureErrorReporter=warn;
const listeners=new Set<FeatureErrorReporter>();
let recent:RecentFeatureError[]=[];
export function setFeatureErrorReporter(next:FeatureErrorReporter|null){reporter=next??warn;}
export function addFeatureErrorListener(fn:FeatureErrorReporter){listeners.add(fn);return()=>{listeners.delete(fn);};}
export const recentFeatureErrors=():RecentFeatureError[]=>recent.map(e=>({...e}));
export function noteFeatureError(area:string,error:unknown,kind:FeatureErrorKind='render',now=Date.now()){
 recent=[{area,kind,at:now},...recent].slice(0,3);
 for(const fn of [reporter,...listeners]){try{fn(area,error,kind);}catch{/* 기록 실패가 화면을 다시 멈추게 하지 않는다 */}}
}
/** 테스트 전용 */
export function resetFeatureErrorsForTest(){reporter=warn;listeners.clear();recent=[];}
