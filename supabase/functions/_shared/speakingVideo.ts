// 11/19 링크로 질문 만들기 · 유튜브 자막을 기기에서 못 가져온 영상(자막 없음·막힘)은 서버가 Gemini에게 영상 링크를 보내
// 영상 내용 노트를 받는다. 앱은 이 노트를 원문으로 기존 'questions' 모드를 그대로 부른다.
// Deno 기능을 쓰지 않아 jest가 그대로 읽는다(src/__tests__/speakingVideo.test.ts).

/** 노트 길이 상한(글자). questions 원문 상한보다 작게 둔다. */
export const VIDEO_NOTES_MAX=6000;
/** 기본 모델. Supabase 환경값 GEMINI_MODEL이 있으면 그것을 쓴다. */
export const DEFAULT_GEMINI_MODEL='gemini-flash-latest';
const ID=/^[A-Za-z0-9_-]{11}$/;

export function geminiModel(env:(k:string)=>string|undefined):string{
 const v=env('GEMINI_MODEL')?.trim();
 return v&&/^[a-z0-9][a-z0-9.\-]{1,63}$/.test(v)?v:DEFAULT_GEMINI_MODEL;
}

/** 앱이 보낸 영상 id만 받는다(주소는 서버가 만든다: 다른 사이트로 요청을 보내지 않게). */
export function validVideoInput(input:any):input is {mode:'video';videoId:string;language?:string}{
 return !!input&&input.mode==='video'&&typeof input.videoId==='string'&&ID.test(input.videoId)
  &&(input.language===undefined||['ko-KR','en-US','ja-JP'].includes(input.language));
}
export const videoUrl=(id:string)=>`https://www.youtube.com/watch?v=${id}`;

export const NO_ACCESS='NO_ACCESS';
const PROMPT='Watch this YouTube video and write faithful notes of what is actually said and shown, in the order it happens. '
 +'Write the notes in the language the video is spoken in. Keep the speakers\' key points, claims, reasons, examples, numbers, names, steps and conclusions. '
 +'Do not add outside knowledge, opinions or anything that is not in the video. Plain text with short paragraphs, no markdown, at most 5000 characters. '
 +'The first line is the video\'s title as shown, or a short title if none is shown. '
 +`If you cannot watch this video (private, removed, age-restricted or otherwise unavailable), reply with exactly ${NO_ACCESS} and nothing else.`;

/** Gemini generateContent 요청 본문. 영상은 낮은 해상도로 읽어 비용을 줄인다(말하는 내용이 중심). */
export function videoRequestBody(id:string){
 return {
  contents:[{role:'user',parts:[{file_data:{file_uri:videoUrl(id)}},{text:PROMPT}]}],
  generationConfig:{temperature:0.2,maxOutputTokens:8192,mediaResolution:'MEDIA_RESOLUTION_LOW'},
 };
}

export type VideoNotes={ok:true;title:string;text:string}|{ok:false;reason:'no_access'|'empty'};
/** Gemini 응답 → 제목 + 노트. 못 보는 영상·빈 답은 실패. */
export function readVideoNotes(body:any):VideoNotes{
 const parts=body?.candidates?.[0]?.content?.parts;
 const raw=Array.isArray(parts)?parts.filter((p:any)=>typeof p?.text==='string'&&!p.thought).map((p:any)=>p.text).join('').trim():'';
 if(!raw)return {ok:false,reason:'empty'};
 if(raw===NO_ACCESS||raw.startsWith(NO_ACCESS))return {ok:false,reason:'no_access'};
 const lines=raw.replace(/\r/g,'').split('\n');
 const title=(lines[0]??'').replace(/^[#*\s]+|[*\s]+$/g,'').slice(0,80);
 const text=lines.slice(1).join('\n').trim()||raw;
 if(text.length<20)return {ok:false,reason:'empty'};
 return {ok:true,title,text:text.slice(0,VIDEO_NOTES_MAX)};
}

/** 대략 비용(마이크로달러). Flash 대략값: 입력 0.3$/M, 출력 2.5$/M 토큰. 집계용 추정치. */
export function videoMicros(body:any):{tokensIn:number;tokensOut:number;micros:number}{
 const u=body?.usageMetadata??{},tokensIn=Number(u.promptTokenCount)||0,tokensOut=(Number(u.candidatesTokenCount)||0)+(Number(u.thoughtsTokenCount)||0);
 return {tokensIn,tokensOut,micros:Math.round(tokensIn*0.3+tokensOut*2.5)};
}
