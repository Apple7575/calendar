import type {ExpoSpeechRecognitionOptions} from 'expo-speech-recognition';

/**
 * BL-33: 말하기·받아쓰기 음성 인식 설정 한 곳. team-reports/design/speech-recognition/README.md ①.
 * - v1: 빌드 54까지 그대로(언어만, 다시 시작 300ms). 비교용으로만 남긴다.
 * - v2: 받아쓰기 힌트, 문장 부호, 질문 낱말 힌트, 오디오 mode 'default'(iOS 자동 음량 조절이 켜짐), 다시 시작 50ms.
 *   라이브러리 기본 mode 'measurement'는 iOS의 신호 처리를 거의 끈다(멀리·잡음에 약함).
 *   iosVoiceProcessingEnabled는 넣지 않는다: 56.0.1은 입력 형식을 읽은 뒤에 voice processing을 켜서(ExpoSpeechRecognizer.swift:348~363)
 *   형식이 어긋나 멈출 수 있다(추정). 실기기 시험 전에는 쓰지 않는다.
 * 보상·기록과 상관없다. 무엇을 듣는지만 바꾼다.
 */
export type SpeechProfile='v1'|'v2';
export const SPEECH_PROFILES:readonly SpeechProfile[]=['v2','v1'];
export const DEFAULT_SPEECH_PROFILE:SpeechProfile='v2';
/** 작업이 끝나고 다음 작업을 켜기까지 기다리는 시간. 이 사이에 한 말은 들리지 않는다. */
/** v2 50 ms, not 0: starting again in the same tick as 'end' may find the audio engine not ready, fail at once and look
 * like silence (Felix review). The gap log shows whether 50 ms is enough on the phone. */
export const RESTART_MS:Record<SpeechProfile,number>={v1:300,v2:50};
export const MAX_HINTS=20;
/** Sample rate of the saved answer audio; 16000 is the fallback if recognition accuracy drops on the device. */
export const SPEAKING_SAMPLE_RATE=8000;

export function speechStartOptions(profile:SpeechProfile,lang:string,hints:readonly string[]=[],record=false):ExpoSpeechRecognitionOptions{
 const base:ExpoSpeechRecognitionOptions={lang,interimResults:true,continuous:true,...(record?{recordingOptions:{persist:true,outputSampleRate:SPEAKING_SAMPLE_RATE,outputEncoding:'pcmFormatInt16'}}:{})};
 if(profile==='v1')return base;
 return {
  ...base,
  iosTaskHint:'dictation',
  addsPunctuation:true,
  iosCategory:{category:'playAndRecord',categoryOptions:['defaultToSpeaker','allowBluetooth'],mode:'default'},
  ...(hints.length?{contextualStrings:hints.slice(0,MAX_HINTS)}:{}),
 };
}

/** 질문·주제 글에서 힌트 낱말을 뽑는다: 띄어쓰기·문장 부호로 나눈 2~20자 낱말, 중복 없이, 앞에서부터 MAX_HINTS개. */
export function speechHints(...texts:(string|undefined|null)[]):string[]{
 const out:string[]=[];
 for(const text of texts){
  if(typeof text!=='string')continue;
  for(const raw of text.split(/[\s.,!?;:·…"'“”‘’()\[\]{}<>~、。！？「」『』（）]+/u)){
   const word=raw.trim();
   if(word.length<2||word.length>20||out.includes(word))continue;
   out.push(word);
   if(out.length>=MAX_HINTS)return out;
  }
 }
 return out;
}
