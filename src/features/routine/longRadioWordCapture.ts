import {addMyWord} from '../../lib/myWords';
import type {RoutineData} from '../../lib/routineModel';
import type {LongProgram} from '../../lib/longRadio';

export type RadioWordSource={program:LongProgram;index:number};
export type RadioWordPreview={front:string;back:string;sentence:string;title:string;reading:string};
const clean=(s:string)=>s.trim().normalize('NFC');
const boundary=(s:string,i:number)=>!(i>0&&i<s.length&&/[\uD800-\uDBFF]/.test(s[i-1])&&/[\uDC00-\uDFFF]/.test(s[i]));
/** RN selection offsets are UTF-16. Never infer a word from a caret or a broken range. */
export function readRadioSelection(text:string,start:number,end:number):string|null{
 if(!Number.isInteger(start)||!Number.isInteger(end)||start<0||end>text.length||end<=start||!boundary(text,start)||!boundary(text,end))return null;
 const word=clean(text.slice(start,end));return word&&word.length<=100?word:null;
}
function sentenceOf(source:RadioWordSource){
 const line=Number.isInteger(source.index)&&source.index>=0?source.program.sentences[source.index]:undefined;
 if(!line?.ja)throw new Error('단어를 고를 원문을 확인해 주세요.');return line;
}
export function radioWordMeaning(source:RadioWordSource,word:string):string{
 const line=sentenceOf(source),term=clean(word);
 if(!term||!line.ja.normalize('NFC').includes(term))return '';
 const match=source.program.words?.find(w=>clean(w.word)===term&&(w.firstSentence===undefined||String(w.firstSentence)===String(line.id)));
 return match?.meaning.trim()??'';
}
export function getRadioWordPreview(data:RoutineData,source:RadioWordSource,word:string,meaning:string):RadioWordPreview{
 const line=sentenceOf(source),front=clean(word),back=meaning.trim();
 if(!front||front.length>100||!line.ja.normalize('NFC').includes(front))throw new Error('이 원문 안의 단어를 100자 이내로 골라 주세요.');
 if(!back||back.length>300)throw new Error('확인한 뜻을 300자 이내로 적어 주세요.');
 if(data.words.some(w=>w.active!==false&&[w.front,w.fields?.Word].some(value=>typeof value==='string'&&clean(value)===front)))throw new Error('이미 단어장에 있어요.');
 const match=source.program.words?.find(w=>clean(w.word)===front&&(w.firstSentence===undefined||String(w.firstSentence)===String(line.id)));
 return {front,back,sentence:line.ja,title:source.program.title,reading:match?.reading??''};
}
/** Call inside update so duplicate checks use the latest persisted state. No new ledger or storage. */
export function saveRadioWord(data:RoutineData,source:RadioWordSource,word:string,meaning:string):RoutineData{
 const preview=getRadioWordPreview(data,source,word,meaning);return addMyWord(data,preview.front,preview.back);
}
