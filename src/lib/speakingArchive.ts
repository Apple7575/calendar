import type {SpeakingFeedback,SpeakingRecord} from './speaking';
import {spokenChars,letters as speechLetters} from './speaking';
import type {SpeakingLanguage} from './speakingTopics';
import {guideKeyForTopic,isGuideKey,PROJECTS_MAX,SCOPE_LEVELS,SCOPE_MAX,topicScope,validPartLabels,validStructureCheck,type GuideKey,type ModelPart,type ScopeLevel,type StructureCheckItem} from '../../supabase/functions/_shared/speakingGuides';
import {cleanRuby,isFuriganaLevel,type RubySeg} from '../../supabase/functions/_shared/speakingRuby';
import {cleanFactCheck} from '../../supabase/functions/_shared/speakingQuestions';

export const ARCHIVE_LIMITS={textWarnBytes:50*1024*1024,audioWarnBytes:2*1024**3,freeWarnBytes:5*1024**3,exportRemindDays:30,reviewFirstDays:3,reviewSecondDays:7} as const;
export type AttemptScores={content:number;structure:number;delivery:number};
export type AttemptAudio={file:string;bytes:number;seconds?:number}; // file: relative to the archive folder
export type ArchiveAttempt={id:string;at:string;day:string;topicId:string;topicTitle:string;question:string;answer:string;spoken?:string;answerChars:number;seconds:number;
 feedback?:SpeakingFeedback;improved?:string;improvedKo?:string;scores?:AttemptScores;progress?:string;
 followUpAnswer?:string;readAloud?:{improved?:number;model?:number};
 audio?:AttemptAudio[];creditedChars?:number;minutes?:number;
 /** 11/16 답 가이드: 코치가 쓴 가이드, 짜임 체크(가이드 칸마다 하나), 면접관이라면 한 줄. 옛 기록에는 없다. */
 guideKey?:GuideKey;structureCheck?:StructureCheckItem[];interviewerAsk?:string;
 /** 11/16 요미가나(일본어): 각 글과 똑같이 이어지는 조각만 남는다. answerRuby는 answer, improvedRuby는 improved, questionRuby는 question. */
 answerRuby?:RubySeg[];improvedRuby?:RubySeg[];questionRuby?:RubySeg[];
 /** 11/19 링크 질문: 원문과 다르게 기억한 것(코치가 원문 맥락으로만 짚은 것). 옛 기록에는 없다. */
 factCheck?:string[]};
/** parts·guideKey·modelRuby: 11/16 가이드 모범답안(칸 이름 붙은 문단). model은 그 문단을 이은 글이라 옛 화면도 그대로 읽는다. */
export type ArchiveModelPart=ModelPart&{ruby?:RubySeg[]};
export type ArchiveQuestion={key:string;question:string;topicId:string;topicTitle:string;model?:string;modelKo?:string;marked?:boolean;reviewStage?:0|1|2;dueDay?:string;
 parts?:ArchiveModelPart[];guideKey?:GuideKey;modelRuby?:RubySeg[];questionRuby?:RubySeg[]};
/** 질문 범위(주제마다 기억). avoidRepeats는 끌 때만 false(겹치지 않게, 기본 켜짐). recentIncludes: 최근 적은 범위(최대 5). */
export type StoredScope={chips?:string[];level?:ScopeLevel;include?:string;exclude?:string;avoidRepeats?:false;recentIncludes?:string[]};
/** 주제마다 기억하는 설정. key는 기본 주제 id('today-story', 언어 꼬리 없이). */
export type TopicSettings={scope?:StoredScope;/** 내 프로젝트 설명: 프로젝트 메모 1~3개 */projects?:string[];/** 언어를 고를 수 있는 주제의 언어 */language?:SpeakingLanguage};
export type SpeakingSettings={record:boolean;/** 11/16 질문 읽어 주기(새 질문마다 저절로). 없으면 켜짐, 끌 때만 false로 남긴다. */readQuestion?:boolean;
 /** 11/16 요미가나 단계. 없으면 'hard'(어려운 한자만). */furigana?:'off'|'all';
 /** 11/16 질문 아래 짜임 칩. 없으면 켜짐, 끌 때만 false. */structureChips?:false;
 topics?:Record<string,TopicSettings>};
export type SpeakingArchive={version:1;attempts:ArchiveAttempt[];questions:Record<string,ArchiveQuestion>;settings:SpeakingSettings;lastExportAt?:string;migratedAt?:string;recoveredBrokenAt?:string};

export const emptyArchive=():SpeakingArchive=>({version:1,attempts:[],questions:{},settings:{record:true}});
/** 11/16 질문 읽어 주기가 켜져 있나(기본 켜짐). */
export const readsQuestion=(a:SpeakingArchive)=>a.settings.readQuestion!==false;
export function questionKey(topicId:string,question:string){return topicId+'|'+question.normalize('NFC').replace(/\s+/g,' ').trim().toLowerCase();}
const keyOf=(x:{topicId:string;question:string})=>questionKey(x.topicId,x.question);

const isObj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
const str=(v:unknown):v is string=>typeof v==='string';
const num=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v);
const validAttempt=(v:unknown):v is ArchiveAttempt=>isObj(v)&&str(v.id)&&str(v.at)&&str(v.day)&&str(v.topicId)&&str(v.topicTitle)&&str(v.question)&&str(v.answer)&&num(v.answerChars)&&num(v.seconds);
const validQuestion=(v:unknown):v is ArchiveQuestion=>isObj(v)&&str(v.question)&&str(v.topicId)&&str(v.topicTitle);

const nat=(v:unknown):v is number=>typeof v==='number'&&Number.isSafeInteger(v)&&v>=0;
const pct=(v:unknown):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=0&&v<=100;
const score=(v:unknown):v is number=>typeof v==='number'&&Number.isInteger(v)&&v>=1&&v<=5;
function cleanFeedback(v:unknown):SpeakingFeedback|undefined{
 if(!isObj(v)||!str(v.good)||!str(v.missed)||!str(v.followUp))return undefined;
 return {good:v.good,missed:v.missed,followUp:v.followUp,...(str(v.goodKo)?{goodKo:v.goodKo}:{}),...(str(v.missedKo)?{missedKo:v.missedKo}:{}),...(str(v.followUpKo)?{followUpKo:v.followUpKo}:{})};
}
function cleanAudio(v:unknown):AttemptAudio[]|undefined{
 if(!Array.isArray(v))return undefined;
 const out:AttemptAudio[]=[];
 for(const x of v)if(isObj(x)&&str(x.file)&&nat(x.bytes))out.push({file:x.file,bytes:x.bytes,...(num(x.seconds)?{seconds:x.seconds}:{})});
 return out;
}
function cleanAttempt(v:unknown):ArchiveAttempt|null{
 if(!validAttempt(v))return null;
 const r=v as unknown as Record<string,unknown>,o:ArchiveAttempt={id:v.id,at:v.at,day:v.day,topicId:v.topicId,topicTitle:v.topicTitle,question:v.question,answer:v.answer,answerChars:v.answerChars,seconds:v.seconds};
 if(str(r.spoken))o.spoken=r.spoken;
 const fb=cleanFeedback(r.feedback);if(fb)o.feedback=fb;
 if(str(r.improved))o.improved=r.improved;
 if(str(r.improvedKo))o.improvedKo=r.improvedKo;
 if(str(r.progress))o.progress=r.progress;
 if(str(r.followUpAnswer))o.followUpAnswer=r.followUpAnswer;
 const sc=r.scores;if(isObj(sc)&&score(sc.content)&&score(sc.structure)&&score(sc.delivery))o.scores={content:sc.content,structure:sc.structure,delivery:sc.delivery};
 const ra=r.readAloud;if(isObj(ra)){const k:{improved?:number;model?:number}={};if(pct(ra.improved))k.improved=ra.improved;if(pct(ra.model))k.model=ra.model;if(k.improved!==undefined||k.model!==undefined)o.readAloud=k;}
 const au=cleanAudio(r.audio);if(au)o.audio=au;
 if(nat(r.creditedChars))o.creditedChars=r.creditedChars;
 if(nat(r.minutes))o.minutes=r.minutes;
 const fixed=guideKeyForTopic(o.topicId),gk=isGuideKey(r.guideKey)?r.guideKey:fixed!=='generic'?fixed:undefined;
 if(isGuideKey(r.guideKey))o.guideKey=r.guideKey;
 if(gk&&validStructureCheck(r.structureCheck,gk))o.structureCheck=r.structureCheck.map(x=>({label:x.label,state:x.state}));
 if(str(r.interviewerAsk)&&r.interviewerAsk.trim())o.interviewerAsk=r.interviewerAsk;
 const fc=cleanFactCheck(r.factCheck);if(fc?.length)o.factCheck=fc;
 const ar=cleanRuby(r.answerRuby,o.answer);if(ar)o.answerRuby=ar;
 const ir=o.improved!==undefined?cleanRuby(r.improvedRuby,o.improved):undefined;if(ir)o.improvedRuby=ir;
 const qr=cleanRuby(r.questionRuby,o.question);if(qr)o.questionRuby=qr;
 return o;
}
/** 가이드 모범답안 문단: 칸 이름이 그 가이드 순서대로이고 글이 있을 때만. 하나라도 틀리면 문단 없이 model만 남는다. */
export function cleanParts(v:unknown,guideKey:GuideKey|undefined):ArchiveModelPart[]|undefined{
 if(!guideKey||!Array.isArray(v)||!v.every(p=>isObj(p)&&str(p.label)&&str(p.text)&&p.text.trim()))return undefined;
 if(!validPartLabels(v.map(p=>p.label),guideKey))return undefined;
 return v.map(p=>{const ruby=cleanRuby(p.ruby,p.text);return {label:p.label,text:p.text,...(ruby?{ruby}:{})}});
}
function cleanQuestion(v:unknown):ArchiveQuestion|null{
 if(!validQuestion(v))return null;
 const r=v as unknown as Record<string,unknown>,o:ArchiveQuestion={key:questionKey(v.topicId,v.question),question:v.question,topicId:v.topicId,topicTitle:v.topicTitle};
 if(str(r.model))o.model=r.model;
 if(str(r.modelKo))o.modelKo=r.modelKo;
 if(r.marked===true)o.marked=true;
 if(r.reviewStage===0||r.reviewStage===1||r.reviewStage===2)o.reviewStage=r.reviewStage;
 if(str(r.dueDay)&&/^\d{4}-\d{2}-\d{2}$/.test(r.dueDay))o.dueDay=r.dueDay;
 if(isGuideKey(r.guideKey))o.guideKey=r.guideKey;
 const parts=cleanParts(r.parts,o.guideKey);if(parts)o.parts=parts;
 const mr=o.model!==undefined?cleanRuby(r.modelRuby,o.model):undefined;if(mr)o.modelRuby=mr;
 const qr=cleanRuby(r.questionRuby,o.question);if(qr)o.questionRuby=qr;
 return o;
}
const LANGS:readonly SpeakingLanguage[]=['ko-KR','ja-JP','en-US'];
const MAX_TOPIC_SETTINGS=60;
/** 저장된 범위를 믿지 않는다: 그 주제 칩에 없는 칩, 긴 글, 모르는 수준은 버린다. */
export function cleanStoredScope(topicId:string,v:unknown):StoredScope|undefined{
 if(!isObj(v))return undefined;
 const t=topicScope(topicId),o:StoredScope={};
 if(Array.isArray(v.chips)&&t){const chips=Array.from(new Set(v.chips.filter((c):c is string=>str(c)&&t.chips.includes(c))));if(chips.length)o.chips=chips;}
 if(t?.levels&&SCOPE_LEVELS.includes(v.level as ScopeLevel))o.level=v.level as ScopeLevel;
 if(str(v.include)&&v.include.trim())o.include=v.include.trim().slice(0,SCOPE_MAX.include);
 if(str(v.exclude)&&v.exclude.trim())o.exclude=v.exclude.trim().slice(0,SCOPE_MAX.exclude);
 if(v.avoidRepeats===false)o.avoidRepeats=false;
 if(Array.isArray(v.recentIncludes)){const r=v.recentIncludes.filter((x):x is string=>str(x)&&!!x.trim()).map(x=>x.trim().slice(0,SCOPE_MAX.include)).slice(0,5);if(r.length)o.recentIncludes=r;}
 return Object.keys(o).length?o:undefined;
}
export const cleanProjects=(v:unknown):string[]|undefined=>{
 if(!Array.isArray(v))return undefined;
 const out=v.filter((x):x is string=>str(x)&&!!x.trim()).map(x=>x.trim().slice(0,PROJECTS_MAX.chars)).slice(0,PROJECTS_MAX.count);
 return out.length?out:undefined;
};
function cleanTopicSettings(v:unknown):Record<string,TopicSettings>|undefined{
 if(!isObj(v))return undefined;
 const out:Record<string,TopicSettings>={};
 for(const [id,x] of Object.entries(v).slice(0,MAX_TOPIC_SETTINGS)){
  if(!id||id.length>100||!isObj(x))continue;
  const o:TopicSettings={},scope=cleanStoredScope(id,x.scope),projects=cleanProjects(x.projects);
  if(scope)o.scope=scope;if(projects)o.projects=projects;
  if(LANGS.includes(x.language as SpeakingLanguage))o.language=x.language as SpeakingLanguage;
  if(Object.keys(o).length)out[id]=o;
 }
 return Object.keys(out).length?out:undefined;
}
export function cleanSettings(s:Record<string,unknown>):SpeakingSettings{
 const topics=cleanTopicSettings(s.topics);
 return {record:s.record!==false,...(s.readQuestion===false?{readQuestion:false}:{}),...(isFuriganaLevel(s.furigana)&&s.furigana!=='hard'?{furigana:s.furigana}:{}),
  ...(s.structureChips===false?{structureChips:false}:{}),...(topics?{topics}:{})};
}

export function parseArchive(raw:string|null):{archive:SpeakingArchive;broken:boolean}{
 if(raw===null)return {archive:emptyArchive(),broken:false};
 let j:unknown;try{j=JSON.parse(raw);}catch{return {archive:emptyArchive(),broken:true};}
 if(!isObj(j))return {archive:emptyArchive(),broken:true};
 const attempts:ArchiveAttempt[]=[],seen=new Set<string>();
 if(Array.isArray(j.attempts))for(const x of j.attempts){const r=cleanAttempt(x);if(r&&!seen.has(r.id)){seen.add(r.id);attempts.push(r);}}
 const questions:Record<string,ArchiveQuestion>={};
 if(isObj(j.questions))for(const x of Object.values(j.questions)){const q=cleanQuestion(x);if(q&&!questions[q.key])questions[q.key]=q;}
 const s=isObj(j.settings)?j.settings:{};
 return {broken:false,archive:{version:1,attempts,questions,settings:cleanSettings(s),...(str(j.lastExportAt)?{lastExportAt:j.lastExportAt}:{}),...(str(j.migratedAt)?{migratedAt:j.migratedAt}:{}),...(str(j.recoveredBrokenAt)?{recoveredBrokenAt:j.recoveredBrokenAt}:{})}};
}

const withQuestion=(qs:Record<string,ArchiveQuestion>,a:{topicId:string;topicTitle:string;question:string}):Record<string,ArchiveQuestion>=>{
 const key=keyOf(a);return qs[key]?qs:{...qs,[key]:{key,question:a.question,topicId:a.topicId,topicTitle:a.topicTitle}};
};
export function upsertAttempt(a:SpeakingArchive,patch:Partial<ArchiveAttempt>&{id:string}):SpeakingArchive{
 const i=a.attempts.findIndex(x=>x.id===patch.id);
 if(i>=0){
  const defined=Object.fromEntries(Object.entries(patch).filter(([,v])=>v!==undefined));
  const next={...a.attempts[i],...defined} as ArchiveAttempt;
  return {...a,attempts:a.attempts.map((x,j)=>j===i?next:x),questions:withQuestion(a.questions,next)};
 }
 if(!validAttempt(patch))return a;
 return {...a,attempts:[...a.attempts,patch],questions:withQuestion(a.questions,patch)};
}

export function fromSpeakingRecord(r:SpeakingRecord):ArchiveAttempt{
 return {id:r.id,at:r.at,day:r.day,topicId:r.topicId,topicTitle:r.topicTitle,question:r.question,answer:r.answer,answerChars:r.answerChars??spokenChars(r.answer),seconds:r.seconds,
  ...(r.feedback?{feedback:r.feedback}:{}),...(r.followUpAnswer!==undefined?{followUpAnswer:r.followUpAnswer}:{}),
  ...(r.creditedChars!==undefined?{creditedChars:r.creditedChars}:{}),...(r.minutes!==undefined?{minutes:r.minutes}:{})};
}
/** Adds routine records the archive doesn't have yet (by id). Existing attempts are never touched. */
export function addMissingRecords(a:SpeakingArchive,records:SpeakingRecord[]):SpeakingArchive{
 const ids=new Set(a.attempts.map(x=>x.id));let out=a;
 for(const r of records)if(!ids.has(r.id)){ids.add(r.id);out=upsertAttempt(out,fromSpeakingRecord(r));}
 return out;
}
export function migrateRecords(a:SpeakingArchive,records:SpeakingRecord[],now:string):SpeakingArchive{
 if(a.migratedAt)return a;
 return {...addMissingRecords(a,records),migratedAt:now};
}

export const attemptsOf=(a:SpeakingArchive,key:string)=>a.attempts.filter(x=>keyOf(x)===key).sort((x,y)=>x.at<y.at?-1:x.at>y.at?1:0);
export function previousAttempt(a:SpeakingArchive,key:string,beforeId?:string):ArchiveAttempt|undefined{
 const list=attemptsOf(a,key),i=beforeId?list.findIndex(x=>x.id===beforeId):-1;
 return i>=0?list[i-1]:list[list.length-1];
}

const addDays=(day:string,n:number)=>{
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(day);if(!m)return day;
 return new Date(Date.UTC(+m[1],+m[2]-1,+m[3]+n)).toISOString().slice(0,10);
};
const isDue=(q:ArchiveQuestion,today:string)=>!!q.marked&&!!q.dueDay&&q.dueDay<=today;
export function questionList(a:SpeakingArchive,today:string){
 const last:Record<string,string>={};
 for(const t of a.attempts){const k=keyOf(t);if(!last[k]||t.at>last[k])last[k]=t.at;}
 const rows=Object.values(a.questions).filter(q=>last[q.key]).sort((x,y)=>last[x.key]<last[y.key]?1:last[x.key]>last[y.key]?-1:0);
 return {due:rows.filter(q=>isDue(q,today)),marked:rows.filter(q=>q.marked&&!isDue(q,today)),rest:rows.filter(q=>!q.marked)};
}
const patchQ=(a:SpeakingArchive,key:string,f:(q:ArchiveQuestion)=>ArchiveQuestion):SpeakingArchive=>a.questions[key]?{...a,questions:{...a.questions,[key]:f(a.questions[key])}}:a;
export function setMarked(a:SpeakingArchive,key:string,on:boolean,today:string):SpeakingArchive{
 return patchQ(a,key,q=>{
  const {marked:_m,reviewStage:_r,dueDay:_d,...rest}=q;
  return on?{...rest,marked:true,reviewStage:0,dueDay:addDays(today,ARCHIVE_LIMITS.reviewFirstDays)}:rest;
 });
}
export function afterAnswer(a:SpeakingArchive,key:string,today:string):SpeakingArchive{
 const q=a.questions[key];if(!q||!isDue(q,today))return a;
 return patchQ(a,key,x=>{
  const {dueDay:_d,...rest}=x;
  return (x.reviewStage??0)===0?{...rest,reviewStage:1,dueDay:addDays(today,ARCHIVE_LIMITS.reviewSecondDays)}:{...rest,reviewStage:2};
 });
}
/** extra(11/16): 가이드 모범답안의 문단·가이드·요미가나. 틀린 것은 저장하지 않는다. */
export function setModelAnswer(a:SpeakingArchive,key:string,model:string,modelKo?:string,extra?:{parts?:ArchiveModelPart[];guideKey?:GuideKey;modelRuby?:RubySeg[]}):SpeakingArchive{
 const q=a.questions[key];if(!q||q.model)return a;
 const guideKey=isGuideKey(extra?.guideKey)?extra!.guideKey:undefined,parts=cleanParts(extra?.parts,guideKey),modelRuby=cleanRuby(extra?.modelRuby,model);
 return patchQ(a,key,x=>({...x,model,...(modelKo?{modelKo}:{}),...(guideKey?{guideKey}:{}),...(parts?{parts}:{}),...(modelRuby?{modelRuby}:{})}));
}
/** 질문의 요미가나(질문을 받을 때 같이 온 것). 질문 글과 똑같을 때만. */
export function setQuestionRuby(a:SpeakingArchive,key:string,ruby:RubySeg[]|undefined):SpeakingArchive{
 const q=a.questions[key],r=q?cleanRuby(ruby,q.question):undefined;if(!q||!r)return a;
 return patchQ(a,key,x=>({...x,questionRuby:r}));
}

const squash=(s:string)=>s.replace(/\s+/g,'');
export function newSentences(older:string,newer:string):string[]{
 const old=squash(older);
 return newer.split(/[.?!。？！\n]+/).map(s=>s.trim()).filter(s=>s&&!old.includes(squash(s)));
}

export function exportMarkdown(a:SpeakingArchive):string{
 const out=['# 말하기 기록',''];
 const keys=new Set<string>(Object.keys(a.questions));for(const t of a.attempts)keys.add(keyOf(t));
 for(const key of keys){
  const list=attemptsOf(a,key);if(!list.length)continue;
  const q=a.questions[key]??{question:list[0].question,topicTitle:list[0].topicTitle};
  out.push(`## ${q.question}`,`주제: ${q.topicTitle}`,'');
  list.forEach((t,i)=>{
   out.push(`### ${i+1}회차 · ${t.day}`,`글자 ${t.answerChars} · ${Math.round(t.seconds)}초`);
   if(t.scores)out.push(`점수: 내용 ${t.scores.content} · 구조 ${t.scores.structure} · 전달력 ${t.scores.delivery}`);
   out.push('','답:',t.answer);
   if(t.feedback){out.push('','피드백:',`- 잘한 점: ${t.feedback.good}`,`- 빠뜨린 점: ${t.feedback.missed}`,`- 되묻기: ${t.feedback.followUp}`);}
   if(t.followUpAnswer)out.push('','되묻는 답:',t.followUpAnswer);
   if(t.improved)out.push('','고친 버전:',t.improved);
   out.push('');
  });
  if(a.questions[key]?.model)out.push('### 모범답안',a.questions[key].model as string,'');
 }
 return out.join('\n');
}

export function storageWarnings(s:{textBytes:number;audioBytes:number;freeBytes:number|null;lastExportAt?:string;firstAttemptAt?:string;now:string}){
 const L=ARCHIVE_LIMITS;
 const moveNow=s.textBytes>L.textWarnBytes||s.audioBytes>L.audioWarnBytes||(s.freeBytes!==null&&s.freeBytes<L.freeWarnBytes);
 let exportDaysAgo:number|null=null;
 const since=s.lastExportAt??s.firstAttemptAt; // never exported: count from the first recorded answer
 if(since){
  const d=Math.floor((Date.parse(s.now)-Date.parse(since))/86400000);
  if(Number.isFinite(d)&&d>=L.exportRemindDays)exportDaysAgo=d;
 }
 return {moveNow,exportDaysAgo};
}

const LCS_CAP=2000;
const letters=(t:string)=>speechLetters(t.toLowerCase()).slice(0,LCS_CAP);
/** 0-100: how much of the source letters were heard, in order (LCS / source letters). */
export function readAloudMatch(source:string,heard:string):number{
 const s=letters(source),h=letters(heard);if(!s.length||!h.length)return 0;
 let prev=new Array<number>(h.length+1).fill(0);
 for(let i=1;i<=s.length;i++){
  const cur=new Array<number>(h.length+1).fill(0);
  for(let j=1;j<=h.length;j++)cur[j]=s[i-1]===h[j-1]?prev[j-1]+1:Math.max(prev[j],cur[j-1]);
  prev=cur;
 }
 return Math.round(prev[h.length]/s.length*100);
}
