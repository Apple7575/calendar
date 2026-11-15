import {isLiveSttAvailable,startContinuousLive} from './stt';
import {speechHints} from './speechOptions';
import {spokenChars} from './speaking';
import {claimStudyAudio} from './studyAudioFocus';
import {loadSpeechProfile,saveSpeechLog} from './speechLog';
import type {SpeakingLanguage} from './speakingTopics';

export type SpeakingStop='denied'|'silent'|'failed';
export const speakingCaptureAvailable=isLiveSttAvailable;
export const SPEAKING_SAMPLE=false;
const CAPTURE_OWNER=Symbol('speaking-capture');
/**
 * Listens until stopped, past Apple's one minute limit. Resolves to a function that stops and returns all that was heard.
 * BL-33: the question (and topic) give the recogniser word hints, and each answer leaves a timing line (speechLog.ts, no words kept).
 */
export async function startSpeakingCapture(_kind:'answer'|'followUp',language:SpeakingLanguage,onText:(text:string)=>void,onStopped:(reason:SpeakingStop)=>void,hint:{question?:string;topic?:string}={},opts:{record?:boolean}={}):Promise<()=>Promise<{text:string;audio:string[]}>>{
 await claimStudyAudio(CAPTURE_OWNER).catch(()=>{}); // any playing study audio or recording stops before the microphone opens
 const profile=await loadSpeechProfile();
 let logged=false;
 let listening:Awaited<ReturnType<typeof startContinuousLive>>|undefined;
 const log=(text:string)=>{if(logged||!listening)return;logged=true;try{void saveSpeechLog({...listening.stats(),at:new Date().toISOString(),profile,lang:language,chars:spokenChars(text)})}catch{}};
 listening=await startContinuousLive(onText,reason=>{log(listening?.text()??'');onStopped(reason)},language,{profile,hints:speechHints(hint.question,hint.topic),record:!!opts.record});
 const started=listening;
 return async()=>{const text=await started.stop();log(text);return {text,audio:started.audioUris()}};
}
