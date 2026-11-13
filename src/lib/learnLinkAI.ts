// 배움 링크 분석: ai-helper의 learn_link 작업을 부른다. 요약이 아니라 ① 내 행동 1~3개 ② 복습 카드 3~6장.
import {invokeHelper} from './aiHelper';
import type {LearnAnalysis,RoutineSlot} from './learnLinks';

/** 보내는 글 상한. 길면 앞 3/4와 끝 1/4을 남긴다(결론이 끝에 오는 영상이 많다). 서버도 같은 값으로 한 번 더 자른다. */
export const LEARN_SOURCE_LIMIT=20000;
export function clipSource(text:string,limit=LEARN_SOURCE_LIMIT):string{
 const clean=text.trim();
 if(clean.length<=limit)return clean;
 const head=Math.floor(limit*0.75),tail=limit-head-3;
 return `${clean.slice(0,head)}\n…\n${clean.slice(clean.length-tail)}`;
}

const text=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
/** 모델 응답을 화면이 믿을 수 있는 꼴로 맞춘다. 행동은 3개, 카드는 6장까지. 둘 다 비면 오류. */
export function normalizeAnalysis(raw:unknown):LearnAnalysis{
 const r=raw as {actions?:unknown;cards?:unknown}|null;
 const actions=(Array.isArray(r?.actions)?r!.actions:[]).map(a=>{
  const x=a as {text?:unknown;kind?:unknown;slot?:unknown};
  const kind:'routine'|'goal'=x?.kind==='goal'?'goal':'routine';
  const slot:RoutineSlot=x?.slot==='morning'?'morning':'evening';
  return {text:text(x?.text,60),kind,slot};
 }).filter(a=>a.text).slice(0,3);
 const cards=(Array.isArray(r?.cards)?r!.cards:[]).map(c=>{
  const x=c as {q?:unknown;a?:unknown};
  return {q:text(x?.q,200),a:text(x?.a,400)};
 }).filter(c=>c.q&&c.a).slice(0,6);
 if(!actions.length&&!cards.length)throw new Error('정리할 내용을 찾지 못했어요. 글을 조금 더 붙여 넣어 주세요.');
 return {actions,cards};
}

export async function analyzeLearnLink(title:string,sourceText:string):Promise<LearnAnalysis>{
 const body=clipSource(sourceText);
 if(body.length<20)throw new Error('내용이 너무 짧아요. 기억나는 내용을 조금 더 적어 주세요.');
 const raw=await invokeHelper<unknown>('learn_link',{title:title.trim().slice(0,200),sourceText:body});
 return normalizeAnalysis(raw);
}
