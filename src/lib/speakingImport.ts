import type {RoutineData} from './routineModel';
import {getDay,routineDay,withDay} from './routineModel';
import {addSpeakingChars,canStartSpeaking,dayRewards,isSimilarSpeech,SPEAKING_POLICY,speakingRecords,speakingStepChars,spokenChars,type SpeakingUncounted} from './speaking';

/**
 * BL-101: a conversation held in the ChatGPT app, pasted here. The speaker says which words were theirs, and nothing is sent anywhere.
 * This is a path of its own, apart from the AI-checked speaking session: no verdict and no seconds exist, so none are stored.
 * Only counts and marks are kept, never the words.
 * Decision #61: half of what app speaking counts, on the same board, 3 steps a day at most, and time without money for the first version.
 * unitsPerChar is in quarters so the fractions add up before one rounding: Japanese 2 x 1/2, English and Spanish 1 x 1/2.
 */
export const SPEAKING_IMPORT_POLICY={unitsPerChar:{ja:4,en:2,es:2},unitsPerCredit:4,dailySteps:3} as const;
export const SPEAKING_IMPORT_DAILY_MINUTES=SPEAKING_IMPORT_POLICY.dailySteps*SPEAKING_POLICY.stepMinutes;
export const SPEAKING_IMPORT_LIMITS={maxChars:20000} as const;
export type ImportLanguage='ja'|'en'|'es';
export const SPEAKING_IMPORT_LANGUAGE_NAME:Record<ImportLanguage,string>={ja:'일본어',en:'영어',es:'스페인어'};
export type ImportMode='own'|'full';
export type ImportSpeaker='me'|'gpt'|'unknown';
/** key is only for the registration id and is never saved. */
export type ImportLine={fingerprint:string;chars:number;key:string};
export type ImportTurn={speaker:ImportSpeaker;text:string;lines:string[];chars:number;koreanMostly:boolean};
export type ImportRow=ImportTurn&{state:'new'|'already'|'repeat';fresh:ImportLine[];selectable:boolean;selected:boolean};
export type SpeakingImport={id:string;source:'chatgpt';language:ImportLanguage;mode:ImportMode;at:string;day:string;confirmedChars:number;fingerprints:string[];rewardDay?:string;creditedChars?:number;stepsPaid?:number;minutes?:number;capped?:boolean;uncounted?:SpeakingUncounted};

export const speakingImportTooLong=(text:string)=>text.length>SPEAKING_IMPORT_LIMITS.maxChars;

/** A label is only ever a known name at the start of a line, so a sentence such as "You know: ..." stays a sentence. */
const ROLE='나의 말|나|you said|you|user|사용자|chatgpt의 말|chatgpt said|gpt said|assistant said|chat gpt|chatgpt|챗gpt|챗지피티|gpt|assistant|system|developer|tool';
const LABELLED=new RegExp('^('+ROLE+')\\s*[:：]\\s*(.*)$','i');
const BARE=new RegExp('^('+ROLE+')$','i');
const CLOCK=/^\s*(오전|오후)?\s*\d{1,2}:\d{2}\s*([ap]\.?m\.?)?\s*$/i;
const HANGUL=/[ᄀ-ᇿㄱ-ㆎ가-힣]/g;
const speakerOf=(label:string):ImportSpeaker=>/^(system|developer|tool)$/i.test(label)?'unknown':/^(나|you|user|사용자)/i.test(label)?'me':'gpt';
function labelOf(line:string){
 // Strip only heading/emphasis around a candidate label; keep the actual speech untouched.
 const candidate=line.replace(/^#{1,6}\s+/,'').replace(/^(\*\*|__)(.+?)\1(.*)$/,'$2$3').trim();
 const match=candidate.match(LABELLED)??candidate.match(BARE);
 return match?{speaker:speakerOf(match[1]),text:match[2]??''}:null;
}
/** Lower case and letters only, so spacing, marks and a label change do not make the same words look new. */
const keyOf=(line:string)=>line.toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');

function turnOf(speaker:ImportSpeaker,lines:string[]):ImportTurn{
 const text=lines.join('\n'),chars=lines.reduce((n,l)=>n+spokenChars(l),0),korean=(text.match(HANGUL)??[]).length;
 return {speaker,text,lines,chars,koreanMostly:chars>0&&korean/chars>.5};
}
/** Reads the text only. Whatever it says, such as an instruction to pay, stays words in a row. */
export function parseSpeakingImport(raw:string,mode:ImportMode){
 let fence:string|null=null;
 const rows=raw.normalize('NFC').split(/\r\n|\r|\n/).map(l=>l.trim()).filter(Boolean).map(text=>{
  const marker=text.match(/^(`{3,}|~{3,})/),inside=!!fence;
  if(marker&&!fence)fence=marker[1];
  else if(marker&&fence&&marker[1][0]===fence[0]&&marker[1].length>=fence.length&&text===marker[1])fence=null;
  return {text,fenced:inside||!!marker,marker:!!marker,header:inside||marker?null:labelOf(text)};
 });
 const labelled=rows.some(r=>r.header),turns:ImportTurn[]=[];
 let speaker:ImportSpeaker=labelled||mode==='full'?'unknown':'me',lines:string[]=[];
 const close=()=>{if(lines.length)turns.push(turnOf(speaker,lines));lines=[]};
 for(const row of rows){
  const {text:l,header}=row;
  if(row.fenced){
   // A quoted transcript is an example, never evidence of the user's own speech.
   if(speaker!=='gpt'){close();speaker='unknown'}
   if(!row.marker)lines.push(l);
   continue;
  }
  if(CLOCK.test(l))continue;
  if(header){close();speaker=header.speaker;if(header.text)lines.push(header.text);continue}
  // Before the first label nobody is known to be speaking, so each line can be chosen by itself.
  if(speaker==='unknown'||!labelled){close();turns.push(turnOf(speaker,[l]))}else lines.push(l);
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

type CreditLine=Pick<ImportLine,'fingerprint'|'chars'>&{key?:string};
const paidSteps=(rows:readonly SpeakingImport[],key:string)=>rows.reduce((n,r)=>n+(r.rewardDay===key&&Number.isSafeInteger(r.stepsPaid)&&r.stepsPaid!>0?r.stepsPaid!:0),0);
/** Words a screen chose earlier may have been registered since, so marks are checked again wherever lines are counted. */
function usableLines(data:RoutineData,input:readonly CreditLine[]){
 const known=knownMarks(data),taken=new Set<string>();
 return input.filter(l=>{
  if(typeof l.fingerprint!=='string'||!Number.isSafeInteger(l.chars)||l.chars<=0||known.has(l.fingerprint)||taken.has(l.fingerprint))return false;
  taken.add(l.fingerprint);return true;
 });
}
/** What registering these lines would credit. Saved and shown from this one sum, so the screen cannot promise something else. */
export function speakingImportCredit(data:RoutineData,input:readonly CreditLine[],language:ImportLanguage,now=Date.now()){
 const P=SPEAKING_IMPORT_POLICY,lines=usableLines(data,input),key=routineDay(new Date(now)),rewards=dayRewards(getDay(data,key));
 const said=lines.map(l=>l.key??'').join('');
 const similar=speakingRecords(data).some(r=>r.status==='settled'&&r.rewardDay===key&&(r.creditedChars??0)>0&&isSimilarSpeech(said,r.answer.normalize('NFC').toLowerCase()));
 // Every line first, one rounding after, so short answers do not each lose their fraction.
 let left=similar?0:Math.floor(lines.reduce((n,l)=>n+l.chars,0)*P.unitsPerChar[language]/P.unitsPerCredit),credited=0,room=Math.max(0,P.dailySteps-paidSteps(speakingImports(data),key)),{chars,steps}=rewards;
 while(left>0&&room>0){
  const need=Math.max(0,speakingStepChars(steps)-chars);
  if(left<need){credited+=left;left=0;break}
  credited+=need;left-=need;chars=0;steps+=1;room-=1;
 }
 // Past the limit the rest is dropped, not carried: carried characters would let app speaking pay them out.
 return {key,lines,credited,similar,capped:left>0,...addSpeakingChars(rewards,credited)};
}

/** Once per id, whatever was tapped or retried. The record, the board and the time are written together. */
export function registerSpeakingImport(data:RoutineData,input:{id:string;language:ImportLanguage;mode:ImportMode;lines:readonly CreditLine[]},now=Date.now()):RoutineData{
 const rows=speakingImports(data);if(rows.some(r=>r.id===input.id)||!canStartSpeaking(data))return data;
 const c=speakingImportCredit(data,input.lines,input.language,now);
 if(!c.lines.length)return data;
 const record:SpeakingImport={id:input.id,source:'chatgpt',language:input.language,mode:input.mode,at:new Date(now).toISOString(),day:c.key,confirmedChars:c.lines.reduce((n,l)=>n+l.chars,0),fingerprints:c.lines.map(l=>l.fingerprint),rewardDay:c.key,creditedChars:c.credited,stepsPaid:c.paid,minutes:c.minutes,...(c.capped?{capped:true}:{}),...(c.similar?{uncounted:'similar' as const}:{})};
 const next:RoutineData={...data,speakingImports:[...rows,record]};
 return c.credited?withDay(next,c.key,d=>({...d,speakingRewards:{chars:c.chars,steps:c.steps},...(c.minutes?{bonus:{...d.bonus,speaking:(Number.isSafeInteger(d.bonus?.speaking)?d.bonus!.speaking!:0)+c.minutes}}:{})})):next;
}
