import type {RubySeg} from '../../../../supabase/functions/_shared/speakingRuby';

/**
 * 11/19 #9KUBV 요미가나는 한자 위에 작게(대표님): AI가 가끔 읽기를 글 안 괄호로 써 준다("勉強（べんきょう）").
 * 그 괄호를 글에서 빼고 한자 위 작은 읽기 조각으로 바꾼다. 어려운 한자('h')로 두어 "어려운 한자만"(기본)에서도 보이고,
 * "끄기"면 숨긴다(단어를 누르면 읽기가 나온다).
 * - 이미 읽기가 붙은 조각 바로 뒤의 "（かな）"는 겹치므로 버린다.
 * - 읽기 조각 안의 글(t)은 건드리지 않는다. 히라가나·가타카나만 든 괄호만 읽기로 본다(그 밖의 괄호는 그대로).
 */
const READ=/^[（(]([ぁ-ゖァ-ヺー]{1,24})[）)]/u;
const INLINE=/([\p{Script=Han}々〆ヶ]{1,16})[（(]([ぁ-ゖァ-ヺー]{1,24})[）)]/gu;

function pushPlain(out:RubySeg[],t:string){
 if(!t)return;
 const last=out[out.length-1];
 if(last&&last.r===undefined)last.t+=t;else out.push({t});
}
export function foldInlineReadings(segs:readonly RubySeg[]):RubySeg[]{
 const out:RubySeg[]=[];
 for(const sg of segs){
  if(sg.r){out.push({...sg});continue}
  let t=sg.t;
  const last=out[out.length-1],m=last?.r?READ.exec(t):null;
  if(m)t=t.slice(m[0].length);
  let at=0;
  for(const x of t.matchAll(INLINE)){
   pushPlain(out,t.slice(at,x.index));
   out.push({t:x[1],r:x[2],lv:'h'});
   at=(x.index??0)+x[0].length;
  }
  pushPlain(out,t.slice(at));
 }
 return out;
}
