import React,{useState} from 'react';
import {localRecallQuestions,morningRecallInput,type MorningRecallInput} from '../../lib/morningRecall';
import {useRoutine} from './RoutineProvider';
import {Action,CardView,Copy} from './ui';

/** BL-85와 같은 CardView·caption·label 구성. 필기와 보상은 읽기만 해요. */
export function MorningRecallHome(){
 const {data,dayKey,ready,now,accountId}=useRoutine();
 if(!ready)return null;
 const input=morningRecallInput(data,now);
 // 보관된 학습 탭도 날짜나 필기가 바뀌면 이전 정답을 남기지 않는다.
 return <MorningRecallCard key={JSON.stringify([accountId,dayKey,input])} input={input}/>;
}

export function MorningRecallCard({input}:{input:MorningRecallInput|null}){
 const [step,setStep]=useState<'ready'|'quiz'|'done'>('ready');
 const [index,setIndex]=useState(0),[revealed,setRevealed]=useState(false);
 const questions=input?localRecallQuestions(input.lines):[],question=questions[index];
 return <CardView>
  <Copy variant="caption" muted>아침에 1분 시험</Copy>
  <Copy variant="label">{input?`${input.subject} · 어제 필기 떠올리기`:'어제 배운 것을 떠올려요'}</Copy>
  {!input?<Copy muted>어제 읽힌 필기가 없어요. 필기를 남기면 다음 날 여기서 복습할 수 있어요.</Copy>
  :!questions.length?<Copy muted>이 필기로는 빈칸 문제를 만들기 어려워요. 낱말이 두 개 이상인 줄을 남겨 주세요.</Copy>
  :step==='ready'?<>
   <Copy>빈칸 {questions.length}개를 머릿속으로 채우고 정답을 확인해요.</Copy>
   <Action label="시험 시작하기" onPress={()=>setStep('quiz')}/>
  </>:step==='done'?<Copy>아침 회상을 마쳤어요.</Copy>:<>
   <Copy variant="caption" muted>{`${index+1} / ${questions.length}`}</Copy>
   <Copy>{question.q}</Copy>
   {revealed?<><Copy>{`정답 · ${question.answer}`}</Copy>
    <Action label={index+1===questions.length?'시험 마치기':'다음 문제'} onPress={()=>{
     if(index+1===questions.length)setStep('done');
     else {setIndex(i=>i+1);setRevealed(false);}
    }}/>
   </>:<Action label="정답 보기" onPress={()=>setRevealed(true)}/>}
  </>}
  <Copy variant="caption" muted>기기 안에서 만든 문제예요. 복습은 보상과 상관없어요.</Copy>
 </CardView>;
}
