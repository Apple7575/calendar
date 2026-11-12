type NativeSpeech=typeof import('expo-speech-recognition')['ExpoSpeechRecognitionModule'];
type Speech=Pick<NativeSpeech,'supportsOnDeviceRecognition'|'isRecognitionAvailable'|'requestPermissionsAsync'|'getStateAsync'|'start'|'stop'|'abort'|'addListener'>;

/** Existing installed native module only. No Expo Go recording/transcribe fallback. */
export function radioSpeechModule():Speech|null{
 const {Platform}=require('react-native');
 if(Platform.OS!=='ios')return null;
 const Constants=require('expo-constants').default;
 if(Constants.appOwnership==='expo')return null;
 try{return require('expo-speech-recognition').ExpoSpeechRecognitionModule??null}catch{return null}
}
export function createRadioSpeechSession(module:Speech,onText:(text:string)=>void,onError:(text:string)=>void,onEnd:()=>void){
 let cancelled=false,started=false,heard='';
 let listeners:{remove:()=>void}[]=[];
 const clear=()=>{listeners.forEach(l=>l.remove());listeners=[]};
 const cancel=()=>{cancelled=true;clear();if(started){started=false;try{module.abort()}catch{}}};
 return {
  text:()=>heard,
  cancel,
  finish:()=>{if(started){try{module.stop()}catch{}}return heard.trim()},
  start:async()=>{
   if(cancelled)return;
   if(!module.isRecognitionAvailable()||!module.supportsOnDeviceRecognition())throw new Error('이 기기에서 일본어 기기 내 음성 인식을 사용할 수 없어요.');
   const permission=await module.requestPermissionsAsync();
   if(cancelled)return;
   if(!permission.granted)throw new Error('마이크·음성 인식 권한이 필요해요. 취소하거나 설정에서 허용해 주세요.');
   const state=await module.getStateAsync();
   if(cancelled)return;
   if(state!=='inactive')throw new Error('다른 음성 인식이 사용 중이에요. 끝난 뒤 다시 시도해 주세요.');
   listeners=[
    module.addListener('result',event=>{if(cancelled||!started)return;heard=event.results[0]?.transcript?.trim()??'';onText(heard)}),
    module.addListener('error',event=>{if(cancelled)return;started=false;clear();try{module.abort()}catch{}onError(event.error==='no-speech'?'들린 말이 없어요. 다시 시도해 주세요.':'음성 인식을 마쳤어요. 권한과 일본어 기기 내 인식 지원을 확인해 주세요.');onEnd()}),
    module.addListener('end',()=>{if(cancelled)return;started=false;clear();onEnd()}),
   ];
   try{started=true;module.start({lang:'ja-JP',interimResults:true,continuous:false,requiresOnDeviceRecognition:true,recordingOptions:{persist:false},iosCategory:{category:'playAndRecord',categoryOptions:['defaultToSpeaker','allowBluetooth'],mode:'default'}})}catch(e){cancel();throw e}
  },
 };
}
export type RadioSpeechSession=ReturnType<typeof createRadioSpeechSession>;
