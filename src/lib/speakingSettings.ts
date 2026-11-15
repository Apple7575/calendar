// 11/16 말하기 설정(말하기 기록 보관함 archive.json의 settings): 요미가나 단계, 짜임 칩, 주제마다 질문 범위·프로젝트 메모·언어.
// 모두 (archive) → 값, (archive, …) → 새 archive 꼴이라 updateArchive(a=>setX(a,…))로 저장한다. 읽기는 기본값이 있어 옛 파일도 그대로 된다.
import {type SpeakingArchive,type StoredScope,type TopicSettings,cleanProjects,cleanStoredScope} from './speakingArchive';
import type {SpeakingLanguage} from './speakingTopics';
import {SPEAKING_TOPICS} from './speakingTopics';
import {baseTopicId,SCOPE_MAX,type SpeakingScope} from '../../supabase/functions/_shared/speakingGuides';
import {DEFAULT_FURIGANA,type FuriganaLevel} from '../../supabase/functions/_shared/speakingRuby';

/** 요미가나 단계: 기본 'hard'(어려운 한자만). */
export const furiganaLevel=(a:SpeakingArchive):FuriganaLevel=>a.settings.furigana??DEFAULT_FURIGANA;
export function setFuriganaLevel(a:SpeakingArchive,level:FuriganaLevel):SpeakingArchive{
 const {furigana:_,...rest}=a.settings;
 return {...a,settings:level==='off'||level==='all'?{...rest,furigana:level}:rest};
}
/** 질문 아래 짜임 칩: 기본 켜짐. */
export const showsStructureChips=(a:SpeakingArchive)=>a.settings.structureChips!==false;
export function setStructureChips(a:SpeakingArchive,on:boolean):SpeakingArchive{
 const {structureChips:_,...rest}=a.settings;
 return {...a,settings:on?rest:{...rest,structureChips:false}};
}

const topicKey=(topicId:string)=>baseTopicId(topicId);
export const topicSettings=(a:SpeakingArchive,topicId:string):TopicSettings=>a.settings.topics?.[topicKey(topicId)]??{};
function patchTopic(a:SpeakingArchive,topicId:string,f:(t:TopicSettings)=>TopicSettings):SpeakingArchive{
 const id=topicKey(topicId),next=f(topicSettings(a,id));
 const topics={...a.settings.topics};
 if(Object.keys(next).length)topics[id]=next;else delete topics[id];
 const {topics:_,...rest}=a.settings;
 return {...a,settings:Object.keys(topics).length?{...rest,topics}:rest};
}
const without=<K extends keyof TopicSettings>(t:TopicSettings,k:K)=>{const {[k]:_,...rest}=t;return rest as TopicSettings};

/** 이 주제에서 고른 질문 범위(없으면 {}: 전체, 겹치지 않게 켜짐). */
export const topicScopeSetting=(a:SpeakingArchive,topicId:string):StoredScope=>topicSettings(a,topicId).scope??{};
/**
 * 범위를 저장한다. 그 주제 칩에 없는 칩, 80자 넘는 글은 버린다. include를 새로 적으면 "최근 적은 범위" 맨 앞에(최대 5개).
 * recentIncludes는 넘기지 않아도 지난 것을 이어 간다.
 */
export function setTopicScope(a:SpeakingArchive,topicId:string,scope:Omit<StoredScope,'recentIncludes'>):SpeakingArchive{
 const prev=topicScopeSetting(a,topicId).recentIncludes??[],inc=scope.include?.trim();
 const recent=inc?[inc,...prev.filter(x=>x!==inc)].slice(0,5):prev;
 const clean=cleanStoredScope(topicKey(topicId),{...scope,recentIncludes:recent});
 return patchTopic(a,topicId,t=>clean?{...t,scope:clean}:without(t,'scope'));
}
/** 내 프로젝트 설명: 저장된 프로젝트 메모(없으면 []: 질문 전에 먼저 받아야 한다). */
export const topicProjects=(a:SpeakingArchive,topicId='my-project'):string[]=>topicSettings(a,topicId).projects??[];
/** 빈 줄은 빼고 1~3개, 각 120자까지. 모두 비우면 지운다. */
export function setTopicProjects(a:SpeakingArchive,topicId:string,projects:string[]):SpeakingArchive{
 const clean=cleanProjects(projects);
 return patchTopic(a,topicId,t=>clean?{...t,projects:clean}:without(t,'projects'));
}
/** 언어를 고를 수 있는 주제(오늘 있었던 일)의 언어. 고른 적 없으면 그 주제의 첫 언어(ko-KR). */
export function topicLanguage(a:SpeakingArchive,topicId:string):SpeakingLanguage{
 const t=SPEAKING_TOPICS.find(x=>x.id===topicKey(topicId)),saved=topicSettings(a,topicId).language;
 return saved&&t?.languages?.includes(saved)?saved:t?.languages?.[0]??t?.language??'ko-KR';
}
export function setTopicLanguage(a:SpeakingArchive,topicId:string,language:SpeakingLanguage):SpeakingArchive{
 const t=SPEAKING_TOPICS.find(x=>x.id===topicKey(topicId));
 if(!t?.languages?.includes(language))return a;
 return patchTopic(a,topicId,s=>language===t.languages![0]?without(s,'language'):{...s,language});
}

/** 이 주제(언어별 기록 포함)에서 최근에 받은 질문, 새것부터, 겹침 없이 n개, 각 200자까지. */
export function recentTopicQuestions(a:SpeakingArchive,topicId:string,n=SCOPE_MAX.avoid):string[]{
 const base=topicKey(topicId),out:string[]=[],seen=new Set<string>();
 const rows=a.attempts.filter(x=>topicKey(x.topicId)===base).sort((x,y)=>x.at<y.at?1:x.at>y.at?-1:0);
 for(const r of rows){
  const q=r.question.trim();if(!q||seen.has(q))continue;
  seen.add(q);out.push(q.slice(0,SCOPE_MAX.avoidItem));if(out.length>=n)break;
 }
 return out;
}
/** 질문 요청에 보낼 범위: 고른 칩·수준·직접 적기, 겹치지 않게가 켜져 있으면 최근 질문 20개. 보낼 것이 없으면 undefined. */
export function scopeRequest(a:SpeakingArchive,topicId:string):SpeakingScope|undefined{
 const s=topicScopeSetting(a,topicId),out:SpeakingScope={};
 if(s.chips?.length)out.chips=s.chips;
 if(s.level)out.level=s.level;
 if(s.include)out.include=s.include;
 if(s.exclude)out.exclude=s.exclude;
 if(s.avoidRepeats!==false){const avoid=recentTopicQuestions(a,topicId);if(avoid.length)out.avoid=avoid;}
 return Object.keys(out).length?out:undefined;
}
/** 질문 카드 부제 "범위: …"에 쓰는 글(칩과 직접 적기를 ' · '로). 고른 것이 없으면 ''(전체). */
export function scopeSummary(a:SpeakingArchive,topicId:string):string{
 const s=topicScopeSetting(a,topicId);
 return [...(s.chips??[]),...(s.include?[s.include]:[]),...(s.level?[s.level]:[])].join(' · ');
}
