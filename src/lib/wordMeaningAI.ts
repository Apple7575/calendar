// 긴 라디오 단어 저장: ai-helper의 word_meaning 작업으로 "이 문장에서의" 짧은 한국어 뜻을 추천받는다.
// 추천은 빈 칸 채우기용일 뿐이라, 실패하면 화면은 조용히 직접 적기로 돌아간다(오류를 띄우지 않는다).
import {invokeHelper} from './aiHelper';

/** 서버(supabase/functions/ai-helper word_meaning)와 같은 상한. */
export const WORD_LIMIT=40,SENTENCE_LIMIT=400,MEANING_LIMIT=40;
export const SUGGEST_TIMEOUT_MS=8000;
export type WordMeaningSuggestion={meaning:string;reading?:string;dictionaryForm?:string;note?:string};

const HIRAGANA=/^[ぁ-ゟー]+$/;
const str=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';

/** 응답을 화면이 믿을 수 있는 꼴로 맞춘다. 뜻이 없으면 null. 읽기는 히라가나일 때만. */
export function normalizeWordMeaning(raw:unknown,word=''):WordMeaningSuggestion|null{
 if(!raw||typeof raw!=='object')return null;
 const r=raw as Record<string,unknown>,meaning=str(r.meaning,MEANING_LIMIT);
 if(!meaning)return null;
 const out:WordMeaningSuggestion={meaning};
 const reading=str(r.reading,60).replace(/\s+/g,'');if(reading&&HIRAGANA.test(reading))out.reading=reading;
 const dictionaryForm=str(r.dictionaryForm,WORD_LIMIT);if(dictionaryForm&&dictionaryForm!==word)out.dictionaryForm=dictionaryForm;
 const note=str(r.note,80);if(note)out.note=note;
 return out;
}

/** 단어가 비었거나 너무 길면 부르지 않고 null. 서버 오류·시간 초과는 throw(부르는 쪽이 조용히 넘긴다). */
export async function suggestWordMeaning(
 {word,sentence,sentenceKo}:{word:string;sentence:string;sentenceKo?:string},
 {timeoutMs=SUGGEST_TIMEOUT_MS,invoke=invokeHelper}:{timeoutMs?:number;invoke?:typeof invokeHelper}={},
):Promise<WordMeaningSuggestion|null>{
 const w=word.trim().normalize('NFC'),s=sentence.trim().slice(0,SENTENCE_LIMIT),ko=(sentenceKo??'').trim().slice(0,SENTENCE_LIMIT);
 if(!w||w.length>WORD_LIMIT||!s)return null;
 let timer:ReturnType<typeof setTimeout>|undefined;
 const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('뜻 추천이 늦어요.')),timeoutMs)});
 try{
  const raw=await Promise.race([invoke<unknown>('word_meaning',ko?{word:w,sentence:s,sentenceKo:ko}:{word:w,sentence:s}),timeout]);
  return normalizeWordMeaning(raw,w);
 }finally{if(timer)clearTimeout(timer)}
}
