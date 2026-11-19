// 집중 과목(대표님 11/16 승인 시안 1·1-2): 기본 과목 + 내가 추가한 과목. 이름과 표지만 고른다(색 고르기 없음).
// 순수 규칙만 여기에 둔다. 저장은 이 기기에만(focusSubjectsStore.ts, 집중 소리·적어 둔 것과 같은 방식).
// 과목 이름은 기록(bookSessions·focusPlans·필기)에 글자 그대로 남으므로, 숨기거나 이름을 바꿔도 예전 기록은 그대로다.
import {SUBJECTS} from './bookStudy';

/** 목록에서 뺀 기본 과목(11/16 대표님: 수능 뺌). 예전 기록과 진행 중인 공부는 그대로 읽는다. */
export const RETIRED_SUBJECTS:readonly string[]=['수능'];
export const SUBJECT_NAME_MAX=20;
export const USER_SUBJECTS_KEY='focus.subjects.v1';
/** 한 사람이 쓰기에 넉넉한 개수. 넘치면 추가를 막는다. */
export const USER_SUBJECTS_MAX=30;

/** 표지 넷(기본·자격증·어학·그 밖). 말하기 검은 고양이 표지를 다시 쓴다. */
export type FocusCoverId='default'|'cert'|'lang'|'other';
export const FOCUS_COVERS:readonly {id:FocusCoverId;label:string;cover:string}[]=[
 {id:'default',label:'기본',cover:'speaking:default'},
 {id:'cert',label:'자격증',cover:'speaking:electrical-engineer'},
 {id:'lang',label:'어학',cover:'speaking:english-interview'},
 {id:'other',label:'그 밖',cover:'speaking:other'},
];
const BUILTIN_COVERS:Record<string,string>={'전기공사기사 실기':'speaking:electrical-engineer','일본어':'speaking:japanese','영어':'speaking:english-interview','기타':'speaking:other'};

export type UserSubject={id:string;name:string;cover:FocusCoverId;at:number;hidden?:true};

const isCover=(v:unknown):v is FocusCoverId=>FOCUS_COVERS.some(c=>c.id===v);
const isSubject=(v:unknown):v is UserSubject=>{
 const o=v as UserSubject;
 return !!o&&typeof o.id==='string'&&!!o.id&&typeof o.name==='string'&&!!o.name.trim()&&o.name.trim().length<=SUBJECT_NAME_MAX&&isCover(o.cover)&&typeof o.at==='number'&&(o.hidden===undefined||o.hidden===true);
};
/** 저장된 값은 믿지 않는다: 깨진 줄은 빼고, 같은 이름이 둘이면 앞의 것만 남긴다. */
export function parseUserSubjects(raw:string|null):UserSubject[]{
 if(!raw)return [];
 try{
  const v=JSON.parse(raw);if(!Array.isArray(v))return [];
  const seen=new Set<string>();
  return v.filter(isSubject).flatMap(({id,name,cover,at,hidden})=>{const key=fold(name);if(seen.has(key))return [];seen.add(key);return [{id,name:name.trim(),cover,at,...(hidden?{hidden}:{})}];});
 }catch{return [];}
}

const fold=(name:string)=>name.trim().toLocaleLowerCase('ko-KR');
/** 기본 과목·내 과목(숨긴 것 포함)과 겹치지 않는 1~20자 이름인지. 문제가 있으면 안내 한 줄, 없으면 null. */
export function subjectNameProblem(name:string,list:readonly UserSubject[],exceptId?:string):string|null{
 const clean=name.trim();
 if(!clean)return '과목 이름을 적어 주세요.';
 if(clean.length>SUBJECT_NAME_MAX)return `과목 이름은 ${SUBJECT_NAME_MAX}자까지예요.`;
 const key=fold(clean);
 if(SUBJECTS.some(s=>fold(s)===key))return '기본 과목에 같은 이름이 있어요.';
 const same=list.find(s=>s.id!==exceptId&&fold(s.name)===key);
 if(same)return same.hidden?'숨긴 과목에 같은 이름이 있어요. 과목 관리에서 다시 보이게 할 수 있어요.':'이미 있는 과목이에요.';
 return null;
}
export function addUserSubject(list:readonly UserSubject[],name:string,cover:FocusCoverId,id:string,now:number):UserSubject[]{
 const problem=subjectNameProblem(name,list);if(problem)throw new Error(problem);
 if(!isCover(cover))throw new Error('표지를 골라 주세요.');
 if(list.length>=USER_SUBJECTS_MAX)throw new Error(`과목은 ${USER_SUBJECTS_MAX}개까지 추가할 수 있어요.`);
 return [...list,{id,name:name.trim(),cover,at:now}];
}
/** 이름만 바꾼다. 예전 기록은 예전 이름으로 남는다. */
export function renameUserSubject(list:readonly UserSubject[],id:string,name:string):UserSubject[]{
 if(!list.some(s=>s.id===id))throw new Error('과목을 찾지 못했어요.');
 const problem=subjectNameProblem(name,list,id);if(problem)throw new Error(problem);
 return list.map(s=>s.id===id?{...s,name:name.trim()}:s);
}
export function setUserSubjectCover(list:readonly UserSubject[],id:string,cover:FocusCoverId):UserSubject[]{
 if(!isCover(cover))return [...list];
 return list.map(s=>s.id===id?{...s,cover}:s);
}
/** 지우지 않고 숨긴다(기록 보존). 숨긴 과목은 타일·칩에 나오지 않는다. */
export function setUserSubjectHidden(list:readonly UserSubject[],id:string,hidden:boolean):UserSubject[]{
 return list.map(s=>s.id!==id?s:hidden?{...s,hidden:true as const}:(({hidden:_h,...rest})=>rest)(s));
}
/** 순서 바꾸기: 한 칸 위(-1)나 아래(+1). 끝이면 그대로. */
export function moveUserSubject(list:readonly UserSubject[],id:string,step:-1|1):UserSubject[]{
 const from=list.findIndex(s=>s.id===id),to=from+step;
 if(from<0||to<0||to>=list.length)return [...list];
 const next=[...list],[item]=next.splice(from,1);next.splice(to,0,item);return next;
}

/**
 * 고를 수 있는 과목: 기본 과목 → 내 과목(숨김 제외) → 하루 순서에 넣은 과목 → 지금 진행 중인 과목.
 * 뺀 기본 과목(수능)과 숨긴 내 과목은 하루 순서에 있어도 빼고, 지금 진행 중일 때만 남긴다(진행 중인 공부를 깨지 않는다).
 */
export function focusSubjectList({userSubjects=[],habitSubjects=[],current}:{userSubjects?:readonly UserSubject[];habitSubjects?:readonly string[];current?:string}):string[]{
 const hidden=new Set(userSubjects.filter(s=>s.hidden).map(s=>fold(s.name))),retired=new Set(RETIRED_SUBJECTS.map(fold));
 const out:string[]=[],seen=new Set<string>();
 const push=(name:string|undefined,force=false)=>{const clean=name?.trim();if(!clean)return;const key=fold(clean);if(seen.has(key))return;if(!force&&(hidden.has(key)||retired.has(key)))return;seen.add(key);out.push(clean);};
 SUBJECTS.forEach(s=>push(s));
 userSubjects.filter(s=>!s.hidden).forEach(s=>push(s.name,true));
 habitSubjects.forEach(s=>push(s));
 push(current,true);
 return out;
}
export const isUserSubject=(name:string,list:readonly UserSubject[])=>list.some(s=>fold(s.name)===fold(name));
/** 과목 표지(RadioCover id). 기본 과목은 말하기 표지, 내 과목은 고른 표지, 그 밖(예전 과목·하루 순서 과목)은 기본 표지. */
export function subjectCover(name:string,list:readonly UserSubject[]):string{
 if(BUILTIN_COVERS[name])return BUILTIN_COVERS[name];
 const mine=list.find(s=>fold(s.name)===fold(name));
 return FOCUS_COVERS.find(c=>c.id===mine?.cover)?.cover??'speaking:default';
}
