// 링크 라디오(대표님 11/13): 유튜브 영상 → AI가 N2 일본어 라디오 대본 → 직접 고침 → 문장 음성 → 긴 라디오에서 듣기.
// 이 파일은 순수 함수만 둔다(저장·네트워크는 linkRadioStore.ts).
import type {LongProgram,LongWord} from './longRadio';

export type LinkSpeaker='하루'|'소라';
/** 회차의 원문 언어(11/20 #2E43M). 영어 회차도 원문은 ja 칸에 둔다(긴 라디오 플레이어의 원문 칸과 같다). */
export type LinkLang='ja'|'en';
/** 링크 붙이기 화면에서 고르는 말. 한국어는 한국어 라디오(koRadioStore)로 만든다. */
export type LinkCreateLang=LinkLang|'ko';
export const LINK_CREATE_LANGS:readonly {id:LinkCreateLang;label:string}[]=[{id:'ja',label:'일본어'},{id:'ko',label:'한국어'},{id:'en',label:'영어'}];
/** 수준 표시: 일본어 N2, 영어 B2~C1. */
export const LINK_LEVEL:Record<LinkLang,string>={ja:'N2',en:'B2~C1'};
/** 저장된 회차의 언어. 예전 회차(언어 없음)는 일본어. */
export const linkLang=(ep:{lang?:LinkLang}):LinkLang=>ep.lang==='en'?'en':'ja';
export type LinkLine={id:string;speaker:LinkSpeaker;ja:string;ko:string;/** 기기에 저장한 문장 음성. 문서 폴더 기준 이름(link-radio/<회차>/<문장>.mp3). 예전 저장은 file:// 절대 경로(읽을 때 바꾼다). 아직 없으면 비움. */audio?:string};
/** 링크 에피소드를 넣을 프로그램. mine=내 링크 라디오, n2=기존 N2 이야기 라디오 뒤, 그 밖은 사용자가 만든 프로그램 id. */
export type LinkProgramId='mine'|'n2'|string;
export type LinkCustomProgram={id:string;title:string;cover:string};
export type LinkEpisode={
 id:string;program:LinkProgramId;title:string;titleJa:string;cover:string;sourceUrl:string;sourceTitle:string;
 /** 원문 언어. 없으면 일본어(11/20 전에 만든 회차). */
 lang?:LinkLang;
 minutes:LinkMinutes;summary:string[];lines:LinkLine[];words:LongWord[];createdAt:number;
 /** draft=편집 중, making=음성 만드는 중, ready=다 됨 */
 status:'draft'|'making'|'ready';
};
export const LINK_MINUTES=[3,6,10] as const;
export type LinkMinutes=typeof LINK_MINUTES[number];
export const LINK_MINUTES_LABEL:Record<LinkMinutes,string>={3:'짧게 · 3분',6:'보통 · 6분',10:'길게 · 10분'};
/** 우리 라디오 표지(RadioCovers의 그림) 중에서 고른다. */
export const LINK_COVERS=['n2-01','n2-02','n2-03','n2-04','n2-05','n2-06','n2-07','n2-08','n2-09','n2-10','program:n2'] as const;
export const LINK_DEFAULT_COVER='n2-04';
export const LINK_LINE_LIMIT=200;
/** 영어 문장은 글자 수가 많다(서버 EN_TTS_TEXT_LIMIT와 같다). */
export const LINK_LINE_LIMIT_EN=300;
export const MINE_PROGRAM_TITLE='내 링크 라디오';

const OPEN='「『（(“',CLOSE='」』）)”',END='。！？!?';
/** 일본어 글을 문장마다 나눈다. 。！？!? 와 줄바꿈이 끝. 「」·（） 안의 ？는 끝으로 보지 않고, 끝 뒤 닫는 괄호는 앞 문장에 붙인다. */
export function splitJapaneseSentences(text:string):string[]{
 const out:string[]=[];let cur='',depth=0;
 const flush=()=>{const t=cur.trim();if(t)out.push(t);cur=''};
 const chars=Array.from(text);
 for(let i=0;i<chars.length;i++){
  const ch=chars[i];
  if(ch==='\n'){flush();depth=0;continue}
  cur+=ch;
  if(OPEN.includes(ch))depth++;
  else if(CLOSE.includes(ch))depth=Math.max(0,depth-1);
  else if(depth===0&&END.includes(ch)){
   while(i+1<chars.length&&(END.includes(chars[i+1])||CLOSE.includes(chars[i+1])))cur+=chars[++i];
   flush();
  }
 }
 flush();
 return out;
}

const EN_ABBR=/(?:^|[\s(])(?:Mr|Mrs|Ms|Dr|Prof|St|vs|etc|e\.g|i\.e|U\.S|a\.m|p\.m)\.$/i;
/** 영어 글을 문장마다 나눈다. . ! ? 뒤에 빈칸과 대문자가 오면 끝(Mr. · U.S. 같은 줄임말 뒤는 잇는다). 줄바꿈도 끝. */
export function splitEnglishSentences(text:string):string[]{
 const out:string[]=[];
 for(const row of text.split('\n')){
  let cur='';
  for(const part of row.split(/(?<=[.!?]["'”’)]?)\s+(?=["'“‘(]?[A-Z])/u)){
   cur=cur?`${cur} ${part}`:part;
   if(EN_ABBR.test(cur))continue;
   if(cur.trim())out.push(cur.trim());cur='';
  }
  if(cur.trim())out.push(cur.trim());
 }
 return out;
}
export const splitLinkSentences=(text:string,lang:LinkLang='ja')=>lang==='en'?splitEnglishSentences(text):splitJapaneseSentences(text);

let seq=0;
export const newLinkId=(prefix:string)=>`${prefix}-${Date.now().toString(36)}-${(seq++).toString(36)}`;

/** 한 블록에 여러 문장이 들어 있으면 문장마다 블록으로 나눈다. 첫 블록이 원래 id·해석을 이어받고, 나머지는 해석을 비운다(만들 때 AI가 채움). */
export function splitLineAt(lines:readonly LinkLine[],index:number,lang:LinkLang='ja'):LinkLine[]{
 const line=lines[index];if(!line)return [...lines];
 const parts=splitLinkSentences(line.ja,lang);
 if(parts.length<2)return [...lines];
 const pieces=parts.map((ja,k)=>k===0?{...line,ja,audio:undefined}:{id:newLinkId('l'),speaker:line.speaker,ja,ko:''});
 return [...lines.slice(0,index),...pieces,...lines.slice(index+1)];
}

const str=(v:unknown,max:number)=>typeof v==='string'?v.trim().slice(0,max):'';
/** AI 응답을 믿을 수 있는 꼴로: 한 줄 = 한 문장(AI가 합쳐 보내도 다시 나눔), 빈 줄 빼기, 단어는 대본에 실제로 나온 것만.
 * 영어는 AI가 보낸 줄을 그대로 둔다(해석이 문장과 짝이라서. 고친 문장은 편집 화면과 만들기 직전에 나눈다). */
export function normalizeLinkScript(raw:unknown,lang:LinkLang='ja'):{titleKo:string;titleJa:string;summary:string[];lines:LinkLine[];words:LongWord[]}{
 const r=(raw??{}) as {titleKo?:unknown;titleJa?:unknown;summary?:unknown;lines?:unknown;words?:unknown};
 const lines:LinkLine[]=[];
 for(const item of Array.isArray(r.lines)?r.lines:[]){
  const x=(item??{}) as {speaker?:unknown;ja?:unknown;ko?:unknown};
  const speaker:LinkSpeaker=x.speaker==='소라'?'소라':'하루';
  const parts=lang==='en'?[str(x.ja,LINK_LINE_LIMIT_EN)].filter(Boolean):splitJapaneseSentences(str(x.ja,LINK_LINE_LIMIT*3));
  parts.forEach((ja,k)=>lines.push({id:newLinkId('l'),speaker,ja:ja.slice(0,lang==='en'?LINK_LINE_LIMIT_EN:LINK_LINE_LIMIT),ko:k===0&&parts.length===1?str(x.ko,300):''}));
 }
 if(!lines.length)throw new Error('대본을 만들지 못했어요. 다시 정리해 주세요.');
 // 영어 단어는 대소문자를 가리지 않고 찾는다(문장 첫 글자).
 const fold=(v:string)=>lang==='en'?v.toLowerCase():v,script=fold(lines.map(l=>l.ja).join(lang==='en'?' ':''));
 const words=(Array.isArray(r.words)?r.words:[]).map(w=>{const x=(w??{}) as {word?:unknown;reading?:unknown;meaning?:unknown};return {word:str(x.word,40),reading:str(x.reading,40),meaning:str(x.meaning,60)}})
  .filter(w=>w.word&&w.meaning&&script.includes(fold(w.word))).slice(0,8)
  .map(w=>({...w,firstSentence:lines.find(l=>fold(l.ja).includes(fold(w.word)))?.id}));
 const summary=(Array.isArray(r.summary)?r.summary:[]).map(v=>str(v,80)).filter(Boolean).slice(0,3);
 return {titleKo:str(r.titleKo,40)||'새 링크 라디오',titleJa:str(r.titleJa,50),summary,lines,words};
}

/** 만들 준비: 빈 문장은 빼고, 남은 블록 중 여러 문장인 것은 나눈다. */
export function cleanLines(lines:readonly LinkLine[],lang:LinkLang='ja'):LinkLine[]{
 let out=lines.filter(l=>l.ja.trim()).map(l=>({...l,ja:l.ja.trim()}));
 for(let i=out.length-1;i>=0;i--)out=splitLineAt(out,i,lang);
 return out;
}
export const linesNeedingKo=(lines:readonly LinkLine[])=>lines.map((l,i)=>l.ko.trim()?-1:i).filter(i=>i>=0);
export const linesNeedingAudio=(lines:readonly LinkLine[])=>lines.map((l,i)=>l.audio?-1:i).filter(i=>i>=0);

// ---- 문장 음성 파일 이름 (Task R) ----
// 앱을 업데이트하면 iOS 문서 폴더의 절대 경로가 바뀐다. 그래서 문서 폴더 기준 이름만 저장하고, 재생 때 지금 문서 폴더로 경로를 만든다.
export const LINK_AUDIO_DIR='link-radio/';
export const safeLinkName=(id:string)=>id.replace(/[^\w-]/g,'_');
/** 저장하는 이름: link-radio/<회차>/<문장>.mp3 (문서 폴더 기준). */
export const linkAudioPath=(episodeId:string,lineId:string)=>`${LINK_AUDIO_DIR}${safeLinkName(episodeId)}/${safeLinkName(lineId)}.mp3`;
export const isLinkAudio=(audio:string|undefined):audio is string=>!!audio&&(audio.startsWith(LINK_AUDIO_DIR)||audio.startsWith('file:'));
/** 재생할 경로. 이름이면 지금 문서 폴더에 붙이고, 아직 바꾸지 않은 예전 절대 경로는 그대로. */
export function linkAudioUri(audio:string|undefined,documentDirectory:string|null|undefined):string|null{
 if(!audio)return null;
 if(audio.startsWith(LINK_AUDIO_DIR))return documentDirectory?`${documentDirectory}${audio}`:null;
 return audio.startsWith('file:')?audio:null;
}
/** 예전에 저장한 절대 경로는 마지막 '/' 뒤 파일 이름만 떼어 이 회차 폴더의 이름으로 바꾼다. 파일은 옮기지 않는다. */
export function migrateLinkEpisode(ep:LinkEpisode):LinkEpisode{
 let moved=false;
 const lines=(Array.isArray(ep.lines)?ep.lines:[]).map(l=>{
  if(!l.audio?.startsWith('file:'))return l;
  const name=l.audio.slice(l.audio.lastIndexOf('/')+1);
  if(!name)return l;
  moved=true;return {...l,audio:`${LINK_AUDIO_DIR}${safeLinkName(ep.id)}/${name}`};
 });
 return moved?{...ep,lines}:ep;
}

/** 긴 라디오 플레이어가 그대로 쓰는 꼴로 바꾼다. 음성이 있는 문장만 넣는다. */
export function linkEpisodeProgram(ep:LinkEpisode):LongProgram&{cover:string;link:true;collection:LinkProgramId}{
 const sentences=ep.lines.filter(l=>l.audio).map(l=>({id:l.id,ja:l.ja,ko:l.ko||undefined,audio:l.audio}));
 // 일본어는 1초에 5자쯤, 영어는 1초에 15자쯤.
 const en=linkLang(ep)==='en',durationSeconds=Math.round(sentences.reduce((n,s)=>n+s.ja.length,0)/(en?15:5));
 // 영어 회차는 lang:'en'으로 넘겨 후리가나·일본어 단어 뜻 AI·일본어 음성 인식을 타지 않게 한다(앱에 든 영어 긴 라디오와 같은 길).
 return {id:ep.id,title:ep.title,...(en?{lang:'en' as const}:{}),subtitle:ep.titleJa||undefined,unit:'문장',durationSeconds,words:ep.words,sentences,cover:ep.cover,link:true,collection:ep.program};
}
