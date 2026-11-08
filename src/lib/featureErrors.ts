/**
 * 오류 칸막이가 잡은 오류를 넘기는 곳 (BL-25). 칸막이는 이 함수만 부르고, 어디에 남길지는 모른다.
 * 기본은 콘솔 경고 한 줄이고, 오류 기록(errorReport)이 켜지면 setFeatureErrorReporter로 바꿔 끼운다.
 * 넘기다가 실패해도 화면 쪽으로 다시 던지지 않는다.
 */
export type FeatureErrorReporter=(area:string,error:unknown)=>void;
const warn:FeatureErrorReporter=(area,error)=>{console.warn('[feature:'+area+'] 이 칸만 쉬어요',error);};
let reporter:FeatureErrorReporter=warn;
export function setFeatureErrorReporter(next:FeatureErrorReporter|null){reporter=next??warn;}
export function noteFeatureError(area:string,error:unknown){try{reporter(area,error);}catch{/* 기록 실패가 화면을 다시 멈추게 하지 않는다 */}}
