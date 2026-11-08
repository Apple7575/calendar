import type {RoutineData} from './routineModel';
import {routineDay} from './routineModel';
import {canStartSpeaking,spokenChars} from './speaking';

/**
 * BL-101: a conversation held in the ChatGPT app, pasted here. The speaker says which words were theirs, and nothing is sent anywhere.
 * This is a path of its own, apart from the AI-checked speaking session: no verdict and no seconds exist, so none are stored.
 * Only counts and marks are kept, never the words. What it pays waits for decision #61, so registering pays nothing yet.
 */
export const SPEAKING_IMPORT_LIMITS={maxChars:20000} as const;
export type ImportLanguage='ja'|'en'|'es';
export type ImportMode='own'|'full';
export type ImportSpeaker='me'|'gpt'|'unknown';
/** key is only for the registration id and is never saved. */
export type ImportLine={fingerprint:string;chars:number;key:string};
export type ImportTurn={speaker:ImportSpeaker;text:string;lines:string[];chars:number;koreanMostly:boolean};
export type ImportRow=ImportTurn&{state:'new'|'already'|'repeat';fresh:ImportLine[];selectable:boolean;selected:boolean};
export type SpeakingImport={id:string;source:'chatgpt';language:ImportLanguage;mode:ImportMode;at:string;day:string;confirmedChars:number;fingerprints:string[]};

export const speakingImportTooLong=(text:string)=>text.length>SPEAKING_IMPORT_LIMITS.maxChars;

/** A label is only ever a known name at the start of a line, so a sentence such as "You know: ..." stays a sentence. */
const LABELLED=/^\s*(나의 말|나|you said|you|user|사용자|chatgpt의 말|chatgpt said|gpt said|assistant said|chat gpt|chatgpt|챗gpt|챗지피티|gpt|assistant)\s*[:：]\s*(.*)$/i;
const BARE=/^\s*(you said|나의 말|chatgpt said|chatgpt의 말)\s*$/i;
const CLOCK=/^\s*(오전|오후)?\s*\d{1,2}:\d{2}\s*([ap]\.?m\.?)?\s*$/i;
const HANGUL=/[ᄀ-ᇿㄱ-ㆎ가-힣]/g;
const speakerOf=(label:string):ImportSpeaker=>/^(나|you|user|사용자)/i.test(label)?'me':'gpt';
/** Lower case and letters only, so spacing, marks and a label change do not make the same words look new. */
const keyOf=(line:string)=>line.toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');

function turnOf(speaker:ImportSpeaker,lines:string[]):ImportTurn{
 const text=lines.join('\n'),chars=lines.reduce((n,l)=>n+spokenChars(l),0),korean=(text.match(HANGUL)??[]).length;
 return {speaker,text,lines,chars,koreanMostly:chars>0&&korean/chars>.5};
}
/** Reads the text only. Whatever it says, such as an instruction to pay, stays words in a row. */
export function parseSpeakingImport(raw:string,mode:ImportMode){
 const rows=raw.normalize('NFC').split(/\r\n|\r|\n/).map(l=>l.trim()).filter(l=>l&&!CLOCK.test(l));
 const labelled=rows.some(l=>LABELLED.test(l)||BARE.test(l)),turns:ImportTurn[]=[];
 if(!labelled)return {labelled,turns:rows.map(l=>turnOf(mode==='own'?'me':'unknown',[l]))};
 let speaker:ImportSpeaker='unknown',lines:string[]=[];
 const close=()=>{if(lines.length)turns.push(turnOf(speaker,lines));lines=[]};
 for(const l of rows){
  const named=l.match(LABELLED),bare=l.match(BARE);
  if(named||bare){close();speaker=speakerOf((named??bare)![1]);if(named?.[2])lines.push(named[2]);continue}
  // Before the first label nobody is known to be speaking, so each line can be chosen by itself.
  if(speaker==='unknown')turns.push(turnOf('unknown',[l]));else lines.push(l);
 }
 close();
 return {labelled,turns};
}

/** Not security: a mark that says "these words again". 53 bits make an accidental match, which would only withhold a line, negligible. */
function mark(s:string){
 let a=0xdeadbeef,b=0x41c6ce57;
 for(let i=0;i<s.length;i++){const c=s.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677)}
 a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);
 b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
 return (4294967296*(2097151&b)+(a>>>0)).toString(36);
}
/**
 * Between conversations, a sentence under 37 letters is the same one only in the same place in the talk, since a learner rightly
 * says it again another day (isSimilarSpeech does not look under 37 either). Inside one paste a line of 8 letters or more counts
 * once, wherever it comes, so copying a sentence cannot add up. Shorter ones such as "sí" all count, each numbered within its place.
 */
const SAME_ANYWHERE=37,ONCE_PER_PASTE=8;
const valid=(r:SpeakingImport|null|undefined):r is SpeakingImport=>!!r&&typeof r==='object'&&typeof r.id==='string'&&Array.isArray(r.fingerprints);
export const speakingImports=(data:RoutineData):SpeakingImport[]=>Array.isArray(data.speakingImports)?data.speakingImports.filter(valid):[];
const knownMarks=(data:RoutineData)=>new Set(speakingImports(data).flatMap(r=>r.fingerprints));

/** The confirm step. Marks are per line, so a turn split differently between two pastes still matches. */
export function prepareSpeakingImport(data:RoutineData,raw:string,mode:ImportMode){
 const parsed=parseSpeakingImport(raw,mode),known=knownMarks(data),said=new Set<string>(),places=new Map<string,number>();
 let before='^';
 const rows=parsed.turns.map((t):ImportRow=>{
  const fresh:ImportLine[]=[];let knownLines=0,repeated=0;
  if(t.speaker!=='gpt')for(const line of t.lines){
   const key=keyOf(line),chars=spokenChars(line);if(!chars)continue;
   const place=before+'|'+key,nth=places.get(place)??0,oncePerPaste=chars>=ONCE_PER_PASTE;
   const fingerprint=mark(chars>=SAME_ANYWHERE?key:oncePerPaste?place:place+'|'+nth);
   before=key;places.set(place,nth+1);
   if(known.has(fingerprint))knownLines+=1;
   else if(oncePerPaste&&said.has(key))repeated+=1;
   else fresh.push({fingerprint,chars,key});
   if(oncePerPaste)said.add(key);
  }
  const state=fresh.length||t.speaker==='gpt'?'new':knownLines?'already':repeated?'repeat':'new',selectable=t.speaker!=='gpt'&&state==='new'&&fresh.length>0;
  return {...t,state,fresh,selectable,selected:selectable&&t.speaker==='me'&&!t.koreanMostly};
 });
 return {labelled:parsed.labelled,rows};
}
export const selectedImportLines=(rows:readonly ImportRow[]):ImportLine[]=>rows.flatMap(r=>r.selected?r.fresh:[]);
/** What the registration id hashes: the chosen words alone, so no label, spacing or language choice changes it, and nothing is cut first. */
export const speakingImportIdSource=(rows:readonly ImportRow[])=>selectedImportLines(rows).map(l=>l.key).join('\n');

/** Once per id, whatever was tapped or retried. Marks are checked again here, because the selection on screen may be stale. */
export function registerSpeakingImport(data:RoutineData,input:{id:string;language:ImportLanguage;mode:ImportMode;lines:readonly Pick<ImportLine,'fingerprint'|'chars'>[]},now=Date.now()):RoutineData{
 const rows=speakingImports(data);if(rows.some(r=>r.id===input.id)||!canStartSpeaking(data))return data;
 const known=knownMarks(data),taken=new Set<string>(),lines=input.lines.filter(l=>{
  if(typeof l.fingerprint!=='string'||!Number.isSafeInteger(l.chars)||l.chars<=0||known.has(l.fingerprint)||taken.has(l.fingerprint))return false;
  taken.add(l.fingerprint);return true;
 });
 if(!lines.length)return data;
 const date=new Date(now);
 return {...data,speakingImports:[...rows,{id:input.id,source:'chatgpt',language:input.language,mode:input.mode,at:date.toISOString(),day:routineDay(date),confirmedChars:lines.reduce((n,l)=>n+l.chars,0),fingerprints:lines.map(l=>l.fingerprint)}]};
}
