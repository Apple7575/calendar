/**
 * 11/18 따라 읽기 노래방을 단어 단위로(대표님 "내가 말한 단어대로 흰색이 되는 게 아닌 것 같은데").
 * 예전(readUpTo)은 글자 하나하나를 6글자 앞까지 찾아 맞춰서, 다른 말을 해도·빠뜨린 단어도 흰색이 됐다.
 * 지금은 원문과 받아 적힌 글을 단어로 나눠 맞은 단어만 칠한다. 빠뜨린 단어는 회색으로 남는다.
 * - 받아 적기 오타(led/lead), 한국어 조사(시스템을/시스템), 숫자(40/forty, 30%/삼십 퍼센트)는 같은 단어로 본다.
 * - "[내 경험: …]" 같은 칸은 내 이야기로 바꿔 말하는 자리라 맞추지 않고, %에도 넣지 않는다.
 * - 일본어(띄어쓰기 없음)는 예전 글자 방식(readUpTo)을 쓰되, 칸 글자는 건너뛴다.
 */
import {readUpTo} from './speakingViewModel';

export type Span=[number,number];
export type ReadMarks={read:Span[];slots:Span[];pct:number};

const SLOT=/\[[^\]\n]{0,300}\]|［[^］\n]{0,300}］/g;
/** 원문에서 "[ … ]" 칸 자리(문자 위치). */
export function slotSpans(source:string):Span[]{
 const out:Span[]=[];SLOT.lastIndex=0;let m:RegExpExecArray|null;
 while((m=SLOT.exec(source)))out.push([m.index,m.index+m[0].length]);
 return out;
}
const inSpans=(i:number,spans:Span[])=>spans.some(([a,b])=>i>=a&&i<b);
export const isJapaneseText=(t:string)=>/[぀-ヿ]/.test(t);

const EDGE=/^[^\p{L}\p{N}%]+|[^\p{L}\p{N}%]+$/gu;
const clean=(w:string)=>w.toLowerCase().replace(EDGE,'').replace(/[’']/g,'');
const HANGUL=/[가-힣]/;

// ── 숫자: 들린 말의 "forty two"·"삼십"·"퍼센트"를 원문처럼 "42"·"30"·"%"로 ──
const EN_ONES:Record<string,number>={zero:0,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,thirteen:13,fourteen:14,fifteen:15,sixteen:16,seventeen:17,eighteen:18,nineteen:19};
const EN_TENS:Record<string,number>={twenty:20,thirty:30,forty:40,fifty:50,sixty:60,seventy:70,eighty:80,ninety:90};
const KO_DIGIT:Record<string,number>={일:1,이:2,삼:3,사:4,오:5,육:6,칠:7,팔:8,구:9};
const PERCENT=new Set(['percent','퍼센트','프로','%']);
function koNumber(w:string):number|null{
 if(!/^[일이삼사오육칠팔구십백]+$/.test(w))return null;
 let total=0,cur=0;
 for(const ch of w){
  if(ch==='백'){total+=(cur||1)*100;cur=0}else if(ch==='십'){total+=(cur||1)*10;cur=0}else cur=KO_DIGIT[ch];
 }
 return total+cur;
}
type Tok={start:number;end:number;norm:string};
/** 원문·들린 말 모두 같은 규칙으로: 숫자 말("forty two"·"삼십")은 숫자로, 뒤따르는 퍼센트는 앞 숫자에 붙인다. */
function normalizeTokens(raw:Tok[]):Tok[]{
 const out:Tok[]=[],w=(k:number)=>raw[k]?.norm??'';
 for(let i=0;i<raw.length;i++){
  const t=raw[i],x=t.norm;let n:number|null=null,used=1;
  const glued=/^([일이삼사오육칠팔구십백]+)(퍼센트|프로)$/.exec(x);
  if(glued){out.push({...t,norm:koNumber(glued[1])+'%'});continue}
  if(x in EN_TENS){n=EN_TENS[x];const nx=w(i+1);if(nx in EN_ONES&&EN_ONES[nx]>0&&EN_ONES[nx]<10){n+=EN_ONES[nx];used=2}}
  else if(x in EN_ONES)n=EN_ONES[x];
  else if(x==='hundred')n=100;
  else{
   // 한국어 숫자 말은 두 글자 이상이거나 바로 뒤에 퍼센트가 올 때만("이 문제"의 "이"를 2로 바꾸지 않게).
   const k=koNumber(x);if(k!==null&&(x.length>=2||PERCENT.has(w(i+1))))n=k;
  }
  const last=out[out.length-1];
  if(n===null){
   if(PERCENT.has(x)&&last&&/^\d+$/.test(last.norm)){last.norm+='%';last.end=t.end;continue}
   out.push({...t});continue;
  }
  out.push({start:t.start,end:raw[i+used-1].end,norm:String(n)});i+=used-1;
 }
 return out;
}
/** 들린 말 → 비교용 단어들. */
export function heardWords(heard:string):string[]{
 return normalizeTokens(heard.split(/\s+/).map(clean).filter(Boolean).map(norm=>({start:0,end:0,norm}))).map(t=>t.norm);
}

// ── 단어 비교 ──
function edit(a:string,b:string,max:number):number{
 if(Math.abs(a.length-b.length)>max)return max+1;
 let prev=Array.from({length:b.length+1},(_,j)=>j);
 for(let i=1;i<=a.length;i++){
  const cur=[i];let best=i;
  for(let j=1;j<=b.length;j++){cur[j]=Math.min(prev[j]+1,cur[j-1]+1,prev[j-1]+(a[i-1]===b[j-1]?0:1));best=Math.min(best,cur[j])}
  if(best>max)return max+1;prev=cur;
 }
 return prev[b.length];
}
const PARTICLES=['에서는','에서도','에서','으로는','으로','에게','까지','부터','처럼','보다','이라고','라고','하고','이랑','랑','은','는','이','가','을','를','에','의','도','로','와','과','만','요'];
function stem(w:string){for(const p of PARTICLES)if(w.length>p.length&&w.endsWith(p))return w.slice(0,-p.length);return w}
/** 원문 단어 a와 들린 단어 b가 같은 단어인지(받아 적기 오타·조사·숫자 형식은 너그럽게). */
export function sameWord(a:string,b:string):boolean{
 if(!a||!b)return false;if(a===b)return true;
 const da=a.replace(/\D/g,''),db=b.replace(/\D/g,'');
 if(da||db)return !!da&&da===db&&a.replace(/[\d%]/g,'')===''&&b.replace(/[\d%]/g,'')===''||stem(a)===stem(b);
 if(HANGUL.test(a)||HANGUL.test(b)){
  const sa=stem(a),sb=stem(b);if(sa===sb)return true;
  const [s,l]=sa.length<=sb.length?[sa,sb]:[sb,sa];
  if(s.length>=2&&l.startsWith(s)&&l.length-s.length<=2)return true;
  return Math.min(a.length,b.length)>=3&&edit(a,b,1)<=1;
 }
 const len=Math.max(a.length,b.length);
 if(len<4)return false;
 return edit(a,b,len>=7?2:1)<=(len>=7?2:1);
}

type Word=Tok;
function sourceWords(source:string,slots:Span[]):Word[]{
 const out:Word[]=[];const re=/\S+/g;let m:RegExpExecArray|null;
 while((m=re.exec(source))){
  const start=m.index,end=start+m[0].length;
  if(slots.some(([a,b])=>start<b&&end>a)){
   // 칸과 붙은 바깥 글자("[…]입니다")는 따로 단어로 본다.
   const pieces:Word[]=[];let s=start;
   for(const [a,b] of slots){if(b<=start||a>=end)continue;if(a>s)pieces.push({start:s,end:a,norm:clean(source.slice(s,a))});s=Math.max(s,b)}
   if(s<end)pieces.push({start:s,end,norm:clean(source.slice(s,end))});
   out.push(...pieces.filter(p=>p.norm));continue;
  }
  const norm=clean(m[0]);if(norm)out.push({start,end,norm});
 }
 return normalizeTokens(out);
}

const NEAR=4,FAR=20;
/** 원문 중 읽은 단어 자리·칸 자리·읽은 %(칸 빼고 원문 단어 중 맞은 비율). */
export function readAloudMarks(source:string,heard:string):ReadMarks{
 const slots=slotSpans(source);
 if(isJapaneseText(source)){
  const upTo=readUpTo(source,heard);
  const total=Array.from(source).filter((c,i)=>/[\p{L}\p{N}]/u.test(c)&&!inSpans(i,slots)).length;
  const done=Array.from(source.slice(0,upTo)).filter((c,i)=>/[\p{L}\p{N}]/u.test(c)&&!inSpans(i,slots)).length;
  return {read:upTo?[[0,upTo]]:[],slots,pct:total?Math.round(done/total*100):0};
 }
 const words=sourceWords(source,slots),h=heardWords(heard),hit=new Array(words.length).fill(false);
 let at=0;
 for(let i=0;i<h.length&&at<words.length;i++){
  let found=-1;
  // 바로 다음 단어가 아니면, 짧은 말(a·the·저·이…)은 들린 다음 단어도 이어서 맞을 때만 인정한다.
  const short=Array.from(h[i]).length<=(HANGUL.test(h[i])?1:3);
  for(let k=at;k<Math.min(words.length,at+NEAR);k++)if(sameWord(words[k].norm,h[i])&&(k===at||!short||(i+1<h.length&&k+1<words.length&&sameWord(words[k+1].norm,h[i+1])))){found=k;break}
  // 여러 단어를 건너뛰었으면: 들린 두 단어가 원문에서 이어서 맞을 때만 멀리 뛴다(우연히 맞는 짧은 말 막기).
  if(found<0&&i+1<h.length)for(let k=at+NEAR;k<Math.min(words.length-1,at+FAR);k++)if(sameWord(words[k].norm,h[i])&&sameWord(words[k+1].norm,h[i+1])){found=k;break}
  if(found<0)continue;
  hit[found]=true;at=found+1;
 }
 const read:Span[]=words.filter((_,k)=>hit[k]).map(w=>[w.start,w.end]);
 return {read,slots,pct:words.length?Math.round(hit.filter(Boolean).length/words.length*100):0};
}

export type Piece={text:string;kind:'read'|'slot'|'rest'};
/** 칠하기 조각(원문 순서). */
export function readPieces(source:string,marks:ReadMarks):Piece[]{
 const kind=(i:number):Piece['kind']=>inSpans(i,marks.slots)?'slot':inSpans(i,marks.read)?'read':'rest';
 const out:Piece[]=[];
 for(let i=0;i<source.length;i++){
  const k=kind(i),last=out[out.length-1];
  if(last&&last.kind===k)last.text+=source[i];else out.push({text:source[i],kind:k});
 }
 return out;
}
