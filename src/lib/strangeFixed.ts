/**
 * BL-90 (#64) "이상해요가 고쳐지면 알려 주기". 단어 카드 "고쳐졌어요"(BL-30)와 같은 방식이에요. 서버 없음.
 * 1. 목록에 남긴 이상해요마다 짧은 번호(5글자)가 붙고, 복사 글 첫 줄에 `번호: #K7Q2X`로 들어가요.
 * 2. 고친 사람(PM)이 아래 STRANGE_FIXED에 `{code:'K7Q2X',build:57}`을 더해 그 빌드에 실어 보내요.
 * 3. 그 빌드를 받은 기기는 목록에서 번호가 같은 줄에 "빌드 57에서 고쳤어요"를 한 번 크게 보여 주고, 그다음엔 칩으로만 남겨요.
 * 번호는 기기 안 id에서 계산해요. 그래서 BL-41 때 남긴 옛 항목도 다시 복사하면 같은 번호가 나와요.
 */
export type StrangeFix={code:string;build:number;/** PM 메모(앱에는 안 보여요) */note?:string};

/** 고친 이상해요 번호. 새 줄은 맨 아래에 더해요. 같은 번호를 두 번 넣지 않아요(테스트가 막아요). */
export const STRANGE_FIXED:readonly StrangeFix[]=[];

/** 헷갈리는 글자(0·O·1·I)를 뺀 32글자. */
export const CODE_ALPHABET='23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
export const CODE_LENGTH=5;
export const isStrangeCode=(code:string)=>code.length===CODE_LENGTH&&[...code].every(ch=>CODE_ALPHABET.includes(ch));

/** id → 5글자 번호(FNV-1a 32비트). id가 없으면(복사만, 목록에 안 남김) null. */
export function strangeCode(id:string):string|null{
 if(!id)return null;
 let h=0x811c9dc5;
 for(let i=0;i<id.length;i++){h^=id.charCodeAt(i);h=Math.imul(h,0x01000193)>>>0;}
 let out='';
 for(let i=0;i<CODE_LENGTH;i++){out+=CODE_ALPHABET[h&31];h>>>=5;}
 return out;
}

/** 이 번호를 고친 빌드. 없으면 null. 같은 번호가 여러 줄이면 맨 처음 줄. */
export function fixedBuild(code:string|null,list:readonly StrangeFix[]=STRANGE_FIXED):number|null{
 if(!code)return null;
 return list.find(f=>f.code===code)?.build??null;
}
