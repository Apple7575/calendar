import type {LongProgram} from '../../lib/longRadio';
import translations from '../../../assets/radio/translations/n2-jp-ko-reviewed-20261112.json';
export const RADIO_PODCAST_RATES=[1,1.25,1.5,1.75,2] as const;
/** Text comparison only; never a pronunciation/accuracy score or a reward verdict. */
export function radioTranscriptMatches(original:string,heard:string){
 const normalize=(value:string)=>value.normalize('NFC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
 return !!normalize(heard)&&normalize(original)===normalize(heard);
}

export type RadioCollection={id:string;title:string;description:string;episodes:LongProgram[];/** 표지 그림 키. 없으면 program:<id> */cover?:string;/** 표지 배지 앞말(N2·N3) */level:string;/** 링크 라디오 프로그램(+로 만든 회차가 들어감) */link?:boolean;/** 한국어 라디오 프로그램(라이브러리의 '한국어 라디오' 칸에 따로 보임, 비어 있어도 있음) */ko?:boolean};
/** 프로그램 묶음. 링크 라디오는 고른 프로그램(N2 이야기 뒤·내 링크 라디오·사용자 프로그램)에 들어간다. 내 링크 라디오는 비어 있어도 보인다. */
import {EN_COLLECTION,EN_LEVELS} from '../../lib/enRadio';
import {KO_COLLECTIONS} from '../../lib/koRadio';
export function radioCollections(programs:LongProgram[],custom:readonly {id:string;title:string;cover:string}[]=[]):RadioCollection[]{
 const linkIn=(id:string)=>programs.filter(p=>p.link&&p.collection===id);
 const list:RadioCollection[]=[
  {id:'n2',level:'N2',title:'일본어 긴 라디오 · N2',description:'일상 속 생각을 일본어 이야기로 들어요.',episodes:[...programs.filter(p=>!p.link&&p.id.startsWith('n2-')),...linkIn('n2')]},
  {id:'original',level:'N3',title:'아침 산책 · N3',description:'익숙한 아침 이야기부터 가볍게 들어요.',episodes:programs.filter(p=>!p.link&&p.lang!=='en'&&p.lang!=='ko'&&!p.id.startsWith('n2-'))},
  ...EN_LEVELS.map(level=>({...EN_COLLECTION[level],level,episodes:programs.filter(p=>p.lang==='en'&&p.level===level)})),
  {id:'mine',level:'N2',link:true,cover:'n2-04',title:'내 링크 라디오',description:'본 영상을 일본어·영어 라디오로 만들어 들어요.',episodes:linkIn('mine')},
  ...custom.map(p=>({id:p.id,level:'N2',link:true,cover:p.cover,title:p.title,description:'내가 만든 프로그램',episodes:linkIn(p.id)})),
  // 한국어 라디오: 비어 있어도 둔다(새 회차 만들기가 그 안에 있다). 오늘 뉴스는 새 회차가 위로.
  ...KO_COLLECTIONS.map(k=>{const eps=programs.filter(p=>p.lang==='ko'&&p.collection===k.id);return {...k,level:'한국어',ko:true,episodes:k.id==='ko-news'?[...eps].reverse():eps}}),
 ];
 return list.filter(c=>c.episodes.length>0||c.id==='mine'||c.ko);
}
/** 회차 작은 글씨: N2 · N2-04 / N2 · 링크 */
export const episodeTag=(p:LongProgram)=>p.lang==='ko'?`한국어 · ${p.subtitle??'라디오'}`:p.link?`${p.lang==='en'?'영어':'N2'} · 링크`:p.lang==='en'?`영어 ${p.level} · ${p.id.toUpperCase()}`:`${p.id.startsWith('n2-')?'N2':'N3'} · ${p.id.toUpperCase()}`;
/** 회차 작은 표지 글씨: 링크 / 한국어 번들 '3화' / 한국어 만든 회차 '만든 회차' / 그 밖은 id(N2-04). */
export const episodeBadge=(p:LongProgram)=>p.link?'링크':p.lang==='ko'?(/^ko-[a-z]+-\d+$/.test(p.id)?`${Number(p.id.split('-').pop())}화`:'만든 회차'):p.id.toUpperCase();
export const coverOf=(p:LongProgram)=>p.cover??p.id;
export const collectionOf=(p:LongProgram)=>p.lang==='ko'?p.collection??'ko-news':p.link?p.collection??'mine':p.lang==='en'?`en-${(p.level??'b2').toLowerCase()}`:p.id.startsWith('n2-')?'n2':'original';
export type RadioPracticeLine={parentIndex:number;start:number;end:number;spanUnit:'unicode-code-point'|'utf16';text:string;key:string;ko?:string};
/** Reviewed stable-ID text only. Audio is never inferred from translation readiness. */
/** Sentence-unit N2 (one clip per sentence): a split sentence is its own line; a paragraph still on its grouped clip keeps its reviewed sentences. */
function splitShadowLines(program:LongProgram):RadioPracticeLine[]{
 const reviewed=translations.entries.filter(entry=>entry.programId===program.id);
 let stale=false;
 const lines=program.sentences.flatMap((item,parentIndex)=>{
  if(item.paragraph!==undefined){
   // Korean only from the reviewed entry for this exact sentence text; a changed source means the review is stale.
   const entry=reviewed.find(e=>e.sentenceId===String(item.id)&&e.reviewed===true&&e.ja===item.ja);
   if(!entry)stale=true;
   return [{parentIndex,start:0,end:Array.from(item.ja).length,spanUnit:'unicode-code-point' as const,text:item.ja,key:String(item.id),ko:entry?.ko}];
  }
  return reviewed.filter(entry=>String(entry.legacyParagraphId)===String(item.id)&&entry.legacyAudioKey===item.audio&&entry.reviewed===true&&Array.from(item.ja).slice(entry.sourceSpan.start,entry.sourceSpan.end).join('')===entry.ja)
   .map(entry=>({parentIndex,start:entry.sourceSpan.start,end:entry.sourceSpan.end,spanUnit:'unicode-code-point' as const,text:entry.ja,key:entry.sentenceId,ko:entry.ko as string|undefined}));
 });
 // Same rule as the paragraph path: one mismatch means the reviewed file no longer fits this program, so no Korean at all.
 return stale?lines.map(line=>({...line,ko:undefined})):lines;
}
export function shadowLines(program:LongProgram):RadioPracticeLine[]{
 if(program.sentences.some(item=>item.paragraph!==undefined))return splitShadowLines(program);
 const reviewed=translations.entries.filter(entry=>entry.programId===program.id);
 if(reviewed.length){
  const mapped=reviewed.map(entry=>{
   const parentIndex=program.sentences.findIndex(parent=>String(parent.id)===String(entry.legacyParagraphId)&&parent.audio===entry.legacyAudioKey);
   const parent=program.sentences[parentIndex];
   if(!parent||entry.reviewed!==true||entry.sourceSpan.unit!=='unicode-code-point'||Array.from(parent.ja).slice(entry.sourceSpan.start,entry.sourceSpan.end).join('')!==entry.ja)return null;
   return {parentIndex,start:entry.sourceSpan.start,end:entry.sourceSpan.end,spanUnit:'unicode-code-point' as const,text:entry.ja,key:entry.sentenceId,ko:entry.ko};
  });
  if(mapped.every(line=>line!==null))return mapped;
 }
 return program.sentences.flatMap((parent,parentIndex)=>{
  const matches=[...parent.ja.matchAll(/[^。！？]+[。！？]*(?:[」』”])?/gu)];
  return matches.filter(m=>m[0].trim()).map(m=>({parentIndex,start:m.index!,end:m.index!+m[0].length,spanUnit:'utf16' as const,text:m[0],key:`${program.id}:${parent.id}:${m.index}`,ko:undefined as string|undefined}));
 });
}
