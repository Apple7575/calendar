import React,{useMemo,useRef,useState} from 'react';
import {Text,View} from 'react-native';
import {useFeatureSwitches} from '../../lib/featureSwitches';
import {pickQuiz,quizChoiceState,recordQuizAnswer,sentenceParts,type QuizQuestion} from '../../lib/japaneseQuiz';
import {n3Deck} from '../../lib/n3Deck';
import {RootScreenProps} from '../../navigation/types';
import {useTheme} from '../../theme/ThemeContext';
import {FeatureBoundary} from './FeatureBoundary';
import {useRoutine} from './RoutineProvider';
import {saveBehind} from './saveBehind';
import {useStudyAudio} from './StudyAudio';
import {Action,CardView,Choice,Copy,Link,Page} from './ui';
import {InfoTip} from './InfoTip';

/**
 * 문장 문제 5개 (BL-67). 고르면 바로 정답·번역·읽기를 보여 주고 "다음". 다시 풀기 반복은 없다.
 * 스위치(새 기능 > 문장 문제)가 꺼져 있거나 그리다 실패하면 안내 한 줄만 보여 주고, 기록은 그대로다.
 */
export function JapaneseQuizScreen(props:RootScreenProps<'JapaneseQuiz'>){
 const [level,setLevel]=useState<'N2'|'N3'|null>(null);
 const switches=useFeatureSwitches(),rest=<Page title="문장 문제" right={<Link label="닫기" onPress={()=>props.navigation.goBack()}/>}><CardView><Copy>문장 문제를 잠시 쉬어요. 푼 기록은 그대로예요.</Copy></CardView></Page>;
 if(!switches.japaneseQuiz)return rest;
 return <FeatureBoundary name="japanese-quiz" fallback={rest}>{level?<QuizBody {...props} level={level}/>:<Page title="문장 문제" right={<Link label="닫기" onPress={()=>props.navigation.goBack()}/>}>
  <View style={{flexDirection:'row',alignItems:'center',gap:2}}><Copy size={20} weight="800">어떤 난이도로 풀까요?</Copy><InfoTip text={['한 번에 5문제씩 풀어요.','답을 고르면 읽기·뜻·해설을 볼 수 있어요.']} label="문장 문제 도움말"/></View>
  <CardView><Copy weight="800">N2 목표 · 100문제</Copy><Copy muted>어휘 뜻 50개 · 빈칸 50개</Copy><Action label="N2 문제 풀기" onPress={()=>setLevel('N2')}/></CardView>
  <CardView><Copy weight="800">N3 · 기존 30문제</Copy><Action label="N3 문제 풀기" secondary onPress={()=>setLevel('N3')}/></CardView>
 </Page>}</FeatureBoundary>;
}

/** 뜻 문제는 target에 밑줄, 빈칸 문제는 답한 뒤 정답을 넣은 문장(정답에 색). */
function Sentence({q,answered}:{q:QuizQuestion;answered:boolean}){
 const {colors:c}=useTheme(),style={color:c.text,fontSize:22,lineHeight:32,fontWeight:'700' as const};
 return <Text style={style}>{sentenceParts(q,answered).map((p,i)=><Text key={i} style={p.mark?{color:c.primary,textDecorationLine:q.type==='meaning'?'underline':'none'}:undefined}>{p.text}</Text>)}</Text>;
}

function QuizBody({navigation,level}:RootScreenProps<'JapaneseQuiz'>&{level:'N2'|'N3'}){
 const {data,updateNow}=useRoutine(),{colors:c}=useTheme();
 const questions=useMemo(()=>pickQuiz(data,new Date(),5,level),[]);// eslint-disable-line react-hooks/exhaustive-deps -- one set per visit
 const [index,setIndex]=useState(0),[picked,setPicked]=useState<string|null>(null),[score,setScore]=useState(0),shownIndex=useRef(0);
 shownIndex.current=index;
 const q=questions[index];
 const note=useMemo(()=>q?(data.words.find(w=>w.fields?.ID===q.wordId&&w.kind!=='sentence')?.fields??n3Deck.notes.find(n=>n.ID===q.wordId)):undefined,[q,data.words]);
 const audio=useStudyAudio(note,'word',!!picked,false);
 const close=<Link label="닫기" onPress={()=>navigation.goBack()}/>;
 if(!questions.length||!q)return <Page title="문장 문제" right={close}><CardView><Copy weight="700">{index?`${questions.length}개 중 ${score}개 맞혔어요.`:'오늘은 더 풀 문제가 없어요.'}</Copy><Action label="학습으로 돌아가기" onPress={()=>navigation.goBack()}/></CardView></Page>;
 const choose=(choice:string)=>{
  if(picked)return;
  const asked=index,correct=choice===q.answer,at=new Date();
  // The answer shows at once. If the save fails, the score comes back, and so does this question if it is still open.
  if(!saveBehind(updateNow,s=>recordQuizAnswer(s,q.id,choice,at),'방금 고른 답을',()=>{if(correct)setScore(n=>n-1);if(shownIndex.current===asked)setPicked(null);}))return;
  setPicked(choice);if(correct)setScore(n=>n+1);
 };
 const next=()=>{setPicked(null);setIndex(i=>i+1);};
 const right=picked===q.answer;
 return <Page title="문장 문제" right={close}>
  <Copy muted size={12}>{`${level} · ${index+1} / ${questions.length} · ${q.type==='meaning'?'밑줄 단어의 뜻은?':'빈칸에 맞는 말은?'}`}</Copy>
  <CardView>
   <Sentence q={q} answered={!!picked}/>
   {q.type==='blank'?<Copy muted size={14}>{q.meaning}</Copy>:null}
   <View style={{gap:8}}>{q.choices.map(choice=>{const s=quizChoiceState(choice,q.answer,picked);return <Choice key={choice} fill labelVariant="lead" label={choice} description={s.wrongPick?'내가 고른 답':undefined} accessibilityLabel={s.isAnswer?`${choice}, 정답`:s.wrongPick?`${choice}, 내가 고른 답`:undefined} selected={s.isAnswer} disabled={!!picked} keepBright={s.isAnswer||s.wrongPick} onPress={()=>choose(choice)}/>;})}</View>
  </CardView>
  {picked?<CardView>
   <Copy weight="800">{right?'맞았어요':`정답: ${q.answer}`}</Copy>
   {q.note?<Copy muted size={13}>{q.note}</Copy>:null}
   <Copy size={14}>{q.reading}</Copy>
   {q.type==='meaning'?<Copy muted size={14}>{q.meaning}</Copy>:null}
   {audio.wordSource!==null?<Link label={`${q.word} 듣기`} onPress={()=>void audio.play('word')}/>:null}
   <Action label={index+1<questions.length?'다음':'끝내기'} onPress={next}/>
  </CardView>:null}
 </Page>;
}
