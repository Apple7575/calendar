import type {BookTimer} from '../../lib/bookStudy';
/** Leaf presentation only: inputs are the persisted transition, never predicted rewards. */
export function focusStartScene(before:BookTimer|undefined,after:BookTimer|undefined,plan:string){
 if(!after||after.phase!=='focus'||!after.running||before?.id===after.id||before?.phase==='focus'||before?.phase==='break'||before?.restEndedAt!==undefined)return null;
 return {key:'focus-start:'+after.id,kind:'focus-start' as const,title:'지금은 한 가지만',result:plan.trim()||after.subject,detail:'친구와 함께, 눈앞의 한 가지부터 시작해요.'};
}
export function focusRestScene(before:BookTimer|undefined,after:BookTimer|undefined){
 if(!before||before.phase!=='focus'||!after||after.phase!=='break'||!after.running||before.id!==after.id)return null;
 const seconds=after.breakSeconds??after.remaining;
 if(!Number.isFinite(seconds)||seconds<=0)return null;
 const minutes=Math.floor(seconds/60),rest=seconds%60,time=rest?`${minutes}분 ${rest}초`:`${minutes}분`;
 return {key:'focus-rest:'+after.id,kind:'focus-rest' as const,title:'잠깐, 숨을 고를까요',result:time+' 쉬는 시간',detail:'어깨 힘을 풀고 편하게 쉬어요. 휴식 타이머는 이미 시작됐어요.'};
}
export function reviewCompleteScene(batchKey:string,count:number,samples:string[],confirmedGain:number){
 const words=[...new Set(samples.filter(Boolean))].slice(0,3);
 const summary=words.length?'이번에 본 단어 · '+words.join(' · '):'답한 내용을 학습 기록에 남겼어요.';
 return {key:'review-complete:'+batchKey,kind:'review-complete' as const,title:'이번 학습을 마쳤어요',result:`${count}장 학습 완료`,detail:summary+(confirmedGain>0?`\n이번 채점 적립 +${confirmedGain}분`:'')};
}
