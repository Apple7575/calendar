// 11/16 일본어 요미가나(ja-JP만): AI가 같은 호출에서 한자 읽기를 표시한 글(마크업)을 함께 쓰고, 서버가 조각(segments)으로 바꿔 돌려준다.
// 마크업: {漢字|かな} 쉬운 한자, {!漢字|かな} 어려운 한자(N3 이상), 셋째 칸은 짧은 한국어 뜻 {!散歩|さんぽ|산책}.
// 조각의 t를 이으면 원래 글과 한 글자도 다르지 않아야 한다. 다르면 요미가나만 버리고 답은 그대로 둔다.
// Deno 기능을 쓰지 않는다: speaking-coach(index.ts), 앱(src/lib/speakingApi.ts·speakingArchive.ts), jest가 같이 읽는다.

/** t: 원래 글 조각. r: 읽기(히라가나·가타카나), lv: 'e' 쉬운 한자 · 'h' 어려운 한자, m: 짧은 한국어 뜻(눌러서 보기). */
export type RubySeg={t:string;r?:string;lv?:'e'|'h';m?:string};
/** 요미가나 단계: 끄기 / 어려운 한자만(기본) / 모든 한자. */
export type FuriganaLevel='off'|'hard'|'all';
export const FURIGANA_LEVELS:readonly FuriganaLevel[]=['off','hard','all'];
export const DEFAULT_FURIGANA:FuriganaLevel='hard';
export const RUBY_MAX={base:16,reading:24,meaning:24,segments:1200} as const;

const HAN=/\p{Script=Han}/u;
const KANA=/^[ぁ-ゖゝ-ゟァ-ヺー-ヿ]+$/u;
const BAD_MEANING=/[{}|\n]/;

/** 이어진 글 조각(읽기 없음)은 하나로 합친다. */
function pushPlain(out:RubySeg[],t:string){
 if(!t)return;
 const last=out[out.length-1];
 if(last&&last.r===undefined)last.t+=t;else out.push({t});
}
/** 마크업 → 조각. 형식이 하나라도 어긋나면 null. */
export function parseRubyMarkup(markup:string):RubySeg[]|null{
 if(typeof markup!=='string')return null;
 const out:RubySeg[]=[];let i=0;
 while(i<markup.length){
  const open=markup.indexOf('{',i),close=markup.indexOf('}',i);
  if(open<0){if(close>=0)return null;pushPlain(out,markup.slice(i));break}
  if(close>=0&&close<open)return null;
  pushPlain(out,markup.slice(i,open));
  const end=markup.indexOf('}',open);if(end<0)return null;
  const inner=markup.slice(open+1,end);if(inner.includes('{'))return null;
  const hard=inner.startsWith('!'),cells=(hard?inner.slice(1):inner).split('|');
  if(cells.length<2||cells.length>3)return null;
  const [t,r,m]=cells;
  if(!t||t.length>RUBY_MAX.base||!HAN.test(t))return null;
  if(!r||r.length>RUBY_MAX.reading||!KANA.test(r))return null;
  if(m!==undefined&&(!m.trim()||m.length>RUBY_MAX.meaning||BAD_MEANING.test(m)))return null;
  out.push({t,r,lv:hard?'h':'e',...(m!==undefined?{m:m.trim()}:{})});
  if(out.length>RUBY_MAX.segments)return null;
  i=end+1;
 }
 return out;
}
export const rubyText=(segs:readonly RubySeg[])=>segs.map(s=>s.t).join('');
/** 서버: 마크업이 맞고 원래 글과 똑같을 때만 조각, 아니면 undefined(요미가나만 버린다). */
export function rubyFor(markup:unknown,text:unknown):RubySeg[]|undefined{
 if(typeof markup!=='string'||typeof text!=='string'||!text)return undefined;
 const segs=parseRubyMarkup(markup);
 return segs&&segs.length&&rubyText(segs)===text?segs:undefined;
}
const isObj=(v:unknown):v is Record<string,unknown>=>!!v&&typeof v==='object'&&!Array.isArray(v);
/**
 * 앱: 받은(또는 저장된) 조각을 믿지 않고 다시 확인한다. 틀린 데가 하나라도 있으면 undefined.
 * text를 주면 조각을 이은 글이 그것과 똑같아야 한다.
 */
export function cleanRuby(v:unknown,text?:string):RubySeg[]|undefined{
 if(!Array.isArray(v)||!v.length||v.length>RUBY_MAX.segments)return undefined;
 const out:RubySeg[]=[];
 for(const s of v){
  if(!isObj(s)||typeof s.t!=='string'||!s.t)return undefined;
  if(s.r===undefined){out.push({t:s.t});continue}
  if(typeof s.r!=='string'||!KANA.test(s.r)||s.r.length>RUBY_MAX.reading||!HAN.test(s.t)||s.t.length>RUBY_MAX.base)return undefined;
  if(s.lv!=='e'&&s.lv!=='h')return undefined;
  if(s.m!==undefined&&(typeof s.m!=='string'||!s.m.trim()||s.m.length>RUBY_MAX.meaning))return undefined;
  out.push({t:s.t,r:s.r,lv:s.lv,...(typeof s.m==='string'?{m:s.m}:{})});
 }
 if(text!==undefined&&rubyText(out)!==text)return undefined;
 return out;
}
/** 화면: 이 단계에서 이 조각 위에 읽기를 보여 주나. */
export const rubyShown=(seg:RubySeg,level:FuriganaLevel)=>!!seg.r&&(level==='all'||(level==='hard'&&seg.lv==='h'));
export const isFuriganaLevel=(v:unknown):v is FuriganaLevel=>v==='off'||v==='hard'||v==='all';

/** AI에게 주는 마크업 규칙. field: 마크업을 쓸 칸 이름, of: 원문 칸 이름. */
export function rubyStyle(pairs:readonly (readonly [string,string])[]):string{
 return ' Furigana: '+pairs.map(([f,of])=>f+' is exactly the text of '+of).join('; ')
  +', copied character for character (same punctuation, spaces and line breaks), with every kanji word marked as {kanji|reading}.'
  +' The reading is in hiragana (katakana only where the word is read that way). Put the okurigana outside the braces: {休|やす}み, {見|み}ます.'
  +' Mark words harder than JLPT N4 with ! as {!kanji|reading|Korean meaning}, the meaning being at most 12 Korean characters; easy words may also carry a meaning.'
  +' Never change, add or drop any character outside the braces, and never put braces or | anywhere else.';
}
