import type {JapanesePracticeCapture} from './japanesePracticeSpeech';

type BrowserResult={isFinal:boolean;0:{transcript:string}};
type BrowserSpeech={lang:string;continuous:boolean;interimResults:boolean;onresult:((e:{results:ArrayLike<BrowserResult>})=>void)|null;onerror:((e:{error:string})=>void)|null;onend:(()=>void)|null;start:()=>void;stop:()=>void;abort:()=>void};

export async function listenToJapanese(onText:(text:string)=>void,onEnd:(text:string,error?:string)=>void):Promise<JapanesePracticeCapture>{
 const browser=globalThis as typeof globalThis&{SpeechRecognition?:new()=>BrowserSpeech;webkitSpeechRecognition?:new()=>BrowserSpeech};
 const Recognition=browser.SpeechRecognition??browser.webkitSpeechRecognition;
 if(!Recognition)throw new Error('이 브라우저에서는 음성 인식을 사용할 수 없어요. Chrome에서 열어 주세요.');
 const speech=new Recognition();
 speech.lang='ja-JP';speech.continuous=true;speech.interimResults=true;
 let latest='',closed=false,requested=false,error:string|undefined;
 let timeout:ReturnType<typeof setTimeout>|undefined;
 let settle:(text:string)=>void=()=>{};
 const done=new Promise<string>(resolve=>{settle=resolve});
 const close=()=>{if(closed)return;closed=true;clearTimeout(timeout);speech.onend=null;speech.onresult=null;speech.onerror=null;settle(error?'':latest);if(!requested||error)onEnd(error?'':latest,error)};
 speech.onresult=e=>{latest=Array.from(e.results,result=>result[0]?.transcript??'').join('');onText(latest)};
 speech.onerror=e=>{
  error=e.error==='not-allowed'?'마이크 권한을 허용해 주세요.':e.error==='no-speech'?'들린 말이 없어요. 다시 시도해 주세요.':'브라우저 음성 인식을 사용할 수 없어요. 잠시 후 다시 시도해 주세요.';
  close();
 };
 speech.onend=close;
 speech.start();
 return {
  finish:()=>{if(!closed&&!requested){requested=true;timeout=setTimeout(()=>{if(closed)return;close();speech.abort()},2000);speech.stop()}return done},
  cancel:()=>{if(closed)return;requested=true;close();speech.abort()},
 };
}
