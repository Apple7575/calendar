import type {LongProgram} from '../../lib/longRadio';
import translations from '../../../assets/radio/translations/n2-jp-ko-reviewed-20261112.json';
export const RADIO_PODCAST_RATES=[1,1.25,1.5,1.75,2] as const;
/** Text comparison only; never a pronunciation/accuracy score or a reward verdict. */
export function radioTranscriptMatches(original:string,heard:string){
 const normalize=(value:string)=>value.normalize('NFC').replace(/[\s\p{P}\p{S}]/gu,'');
 return !!normalize(heard)&&normalize(original)===normalize(heard);
}

export type RadioCollection={id:'n2'|'original';title:string;description:string;episodes:LongProgram[]};
export function radioCollections(programs:LongProgram[]):RadioCollection[]{
 return [
  {id:'n2' as const,title:'일본어 긴 라디오 · N2',description:'일상 속 생각을 일본어 이야기로 들어요.',episodes:programs.filter(p=>p.id.startsWith('n2-'))},
  {id:'original' as const,title:'아침 산책 · N3',description:'익숙한 아침 이야기부터 가볍게 들어요.',episodes:programs.filter(p=>!p.id.startsWith('n2-'))},
 ].filter(c=>c.episodes.length>0);
}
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
