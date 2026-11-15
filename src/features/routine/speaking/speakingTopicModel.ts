// 11/16 주제 페이지(시안 1·2번)의 순수 계산: 큰 알약이 할 일, 답한 질문 줄, 거르기, 줄 머리글.
import {questionKey,type ArchiveQuestion,type SpeakingArchive} from '../../../lib/speakingArchive';
import type {SpeakingTopic} from '../../../lib/speakingTopics';
import {baseTopicId} from '../../../../supabase/functions/_shared/speakingGuides';
import {questionSummaries,shortDay,type QuestionSummary} from './speakingViewModel';

/** 질문이 정해진 주제(임원 면접·내 질문 묶음)인가. 아니면 AI가 질문한다(기타 포함). */
export const isFixedTopic=(t:SpeakingTopic)=>!!t.questions?.length;
const due=(q:ArchiveQuestion,today:string)=>!!q.marked&&!!q.dueDay&&q.dueDay<=today;

export type TopicRow={q:ArchiveQuestion;summary:QuestionSummary;due:boolean;coach?:string};
/** 이 주제(언어별 기록 포함)에서 답한 질문, 최근에 답한 것부터. coach: 마지막 회차 코치 한 줄(빠뜨린 점). */
export function topicRows(a:SpeakingArchive,topicId:string,today:string):TopicRow[]{
 const base=baseTopicId(topicId),mine=a.attempts.filter(t=>baseTopicId(t.topicId)===base);
 const stats=questionSummaries(mine,questionKey),lastCoach:Record<string,{at:string;text:string}>={};
 for(const t of mine){const k=questionKey(t.topicId,t.question),m=t.feedback?.missed;if(m&&(!lastCoach[k]||t.at>lastCoach[k].at))lastCoach[k]={at:t.at,text:m}}
 return Object.values(a.questions).filter(q=>stats[q.key]&&baseTopicId(q.topicId)===base)
  .sort((x,y)=>stats[x.key].lastAt<stats[y.key].lastAt?1:stats[x.key].lastAt>stats[y.key].lastAt?-1:0)
  .map(q=>({q,summary:stats[q.key],due:due(q,today),...(lastCoach[q.key]?{coach:lastCoach[q.key].text}:{})}));
}
/** 질문이 정해진 주제에서 아직 한 번도 답하지 않은 질문(주제 순서대로). */
export function unansweredQuestions(topic:SpeakingTopic,a:SpeakingArchive):string[]{
 const done=new Set(a.attempts.map(t=>questionKey(t.topicId,t.question)));
 return (topic.questions??[]).filter(q=>!done.has(questionKey(topic.id,q)));
}

export type PillTarget=
 |{kind:'question';question:string;label:string}
 |{kind:'new';label:string}
 |{kind:'notes';label:string};
/**
 * 큰 흰 알약.
 * - 질문이 정해진 주제: 오늘 다시 답할 차례인 질문 → 아직 안 한 질문 → 다 했으면 처음부터. "다음 질문 답하기 · 안 한 질문 N개".
 * - AI 주제: "새 질문 받기". 내 프로젝트 설명은 프로젝트 메모가 없으면 메모부터 받는다(notes).
 */
export function topicPillTarget({topic,archive,today,projects=0}:{topic:SpeakingTopic;archive:SpeakingArchive;today:string;projects?:number}):PillTarget{
 if(!isFixedTopic(topic)){
  if(baseTopicId(topic.id)==='my-project'&&projects<1)return {kind:'notes',label:'새 질문 받기'};
  return {kind:'new',label:'새 질문 받기'};
 }
 const left=unansweredQuestions(topic,archive),list=topic.questions!;
 const dueRow=topicRows(archive,topic.id,today).find(r=>r.due&&r.q.topicId===topic.id);
 const label=left.length?'다음 질문 답하기 · 안 한 질문 '+left.length+'개':'처음부터 다시 답하기';
 if(dueRow)return {kind:'question',question:dueRow.q.question,label:left.length?label:'다시 답할 질문 답하기'};
 return {kind:'question',question:left[0]??list[0],label};
}

export type RowFilter='all'|'due'|'marked';
export function filterRows(rows:readonly TopicRow[],f:RowFilter):TopicRow[]{
 return f==='due'?rows.filter(r=>r.due):f==='marked'?rows.filter(r=>r.q.marked):[...rows];
}
/** 줄 머리글: "3회 · 어제 · 내용 4 구조 3". 점수가 없으면 글자 수. */
export function rowMeta(r:TopicRow,today:string){
 const sc=r.summary.last,parts=[r.summary.count+'회',shortDay(r.summary.lastDay,today)];
 parts.push(sc?'내용 '+sc.content+' 구조 '+sc.structure:r.summary.lastChars.toLocaleString('ko-KR')+'자');
 return parts.join(' · ');
}
