// 11/16 질문 읽어 주기: speaking-coach mode 'speak'. 질문 글만 받아 서버 키로 gpt-4o-mini-tts mp3를 만든다.
// 사용자 목소리는 받지 않는다. Deno 기능을 쓰지 않아 jest(src/__tests__/questionVoice.test.ts)로 시험한다.
export const SPEAK_MAX=400;
export const SPEAK_MODEL='gpt-4o-mini-tts';
// ai-helper 라디오와 같은 대략값(1자 ≈ 50 micros, 사용량 기록용). 한국어·영어는 조금 많게 잡힌다.
export const SPEAK_MICROS_PER_CHAR=50;
/** 옛 서버가 모르는 모드에 주는 글. 앱은 이 글의 400을 "아직 읽어 주기 없음"으로 본다. 다른 거절에는 쓰지 않는다. */
export const UNKNOWN_MODE_MESSAGE='요청을 확인해 주세요.';
type Lang='ko-KR'|'ja-JP'|'en-US';
const RULE={
 ko:' 질문 본문만 한 번 읽고, 앞말·설명·번역·반복을 덧붙이지 마세요.',
 ja:'質問の本文だけを一度読み、前置き、説明、翻訳、繰り返しを追加しないでください。',
 en:' Read only the question text once. Add no preface, explanation, translation or repetition.',
};
export const SPEAK_VOICES:Record<Lang,{voice:string;instructions:string;speed:number}>={
 'ko-KR':{voice:'marin',instructions:'차분하고 따뜻한 한국어 면접관처럼, 자연스러운 억양으로 또박또박 질문해 주세요.'+RULE.ko,speed:0.95},
 'ja-JP':{voice:'marin',instructions:'標準的な日本語で、落ち着いた面接官のように自然な抑揚で質問してください。日本語能力試験N3レベルの学習者向けに、少しゆっくり、はっきり話してください。'+RULE.ja,speed:0.9},
 'en-US':{voice:'cedar',instructions:'Speak as a friendly, clear US English job interviewer asking a question, with natural intonation at a calm pace.'+RULE.en,speed:0.95},
};
export const speakLanguage=(v:unknown):Lang=>v==='ja-JP'||v==='en-US'?v:'ko-KR';
/** null이면 통과. 비었음·언어 틀림은 400, 400자 넘음은 413. 모르는 모드 글(UNKNOWN_MODE_MESSAGE)은 쓰지 않는다. */
export function checkSpeakInput(input:any):{status:number;message:string}|null{
 const t=input?.text;
 if(typeof t!=='string'||!t.trim())return {status:400,message:'읽을 질문이 없어요.'};
 if(t.length>SPEAK_MAX)return {status:413,message:'질문이 너무 길어요.'};
 if(input.language!==undefined&&input.language!=='ko-KR'&&input.language!=='ja-JP'&&input.language!=='en-US')return {status:400,message:'질문 언어를 확인해 주세요.'};
 return null;
}
/** OpenAI /v1/audio/speech 본문. */
export function speakBody(text:string,language:unknown){
 const v=SPEAK_VOICES[speakLanguage(language)];
 return {model:SPEAK_MODEL,voice:v.voice,input:text.trim(),instructions:v.instructions,response_format:'mp3',speed:v.speed};
}
export const speakMicros=(text:string)=>text.trim().length*SPEAK_MICROS_PER_CHAR;
export function bytesToBase64(bytes:Uint8Array):string{
 let bin='';
 for(let i=0;i<bytes.length;i+=0x8000)bin+=String.fromCharCode(...bytes.subarray(i,i+0x8000));
 return btoa(bin);
}
