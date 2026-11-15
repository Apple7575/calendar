import {SPEAKING_SAMPLE_RATE} from '../../lib/speechOptions';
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
export const RADIO_STT_START_TIMEOUT_MS=5000;
export const RADIO_STT_DRAIN_TIMEOUT_MS=4000;
const BUSY='이전 음성 인식이 정리 중이거나 다른 인식이 사용 중이에요. 끝난 뒤 다시 시도해 주세요.';
const UNCONFIRMED='음성 인식의 시작·종료를 확인하지 못했어요. 지금은 다시 시작하지 않아요.';
type Lease={id:symbol;issued:boolean;acknowledged:boolean;ended:boolean;blocked:boolean};
// The native bus has no sessionId. Keep the old owner/listeners until terminal end + inactive,
// even when getStateAsync reports inactive early. Never transfer a timed-out lease to B.
const owners=new WeakMap<Speech,Lease>();

/** record: also keep this turn's audio as a cache file (expo-speech-recognition persist) and hand its uri to onAudio.
 * The caller owns the file and deletes it; nothing is uploaded. If the recording start throws, it starts again without recording. */
export type RadioSpeechOptions={record?:boolean;onAudio?:(uri:string)=>void};
export function createRadioSpeechSession(module:Speech,onText:(text:string)=>void,onError:(text:string)=>void,onEnd:()=>void,lang='ja-JP',options:RadioSpeechOptions={}){
 let recording=!!options.record,errored=false,failed=false;
 let cancelled=false,attempted=false,heard='',lease:Lease|undefined,requested:'stop'|'abort'|'native'|null=null,sent=false;
 let listeners:{remove:()=>void}[]=[],timer:ReturnType<typeof setTimeout>|undefined;
 let resolveStart:(active:boolean)=>void=()=>{},rejectStart:(error:Error)=>void=()=>{};
 let resolveClosed:()=>void=()=>{},rejectClosed:(error:Error)=>void=()=>{};
 const closed=new Promise<void>((resolve,reject)=>{resolveClosed=resolve;rejectClosed=reject});
 void closed.catch(()=>{}); // Lifecycle cleanup may be fire-and-forget; a timed-out lease still stays quarantined.
 const owns=()=>!!lease&&owners.get(module)===lease;
 const clearTimer=()=>{if(timer!==undefined){clearTimeout(timer);timer=undefined}};
 const clear=()=>{clearTimer();listeners.forEach(listener=>listener.remove());listeners=[]};
 const release=()=>{if(!owns())return;clear();owners.delete(module);resolveClosed()};
 const quarantine=()=>{
  if(!owns())return;
  lease!.blocked=true;clearTimer();rejectStart(new Error(UNCONFIRMED));rejectClosed(new Error(UNCONFIRMED));
  if(!cancelled)onError(UNCONFIRMED);
  cancelled=true;
  // Keep terminal listeners: late native start must be aborted by this same owner, never by B.
  if(!requested)requested='abort';
 };
 const deadline=(ms:number)=>{if(timer===undefined)timer=setTimeout(quarantine,ms)};
 const sendTerminal=()=>{
  if(!owns()||!lease!.issued||!lease!.acknowledged||lease!.ended||sent||requested==='native'||!requested)return;
  sent=true;
  try{if(requested==='abort')module.abort();else module.stop()}catch{quarantine()}
 };
 const terminate=(kind:'abort'|'stop')=>{
  if(!lease||!owns()){if(!lease)resolveClosed();return closed}
  if(!lease.issued){release();return closed}
  if(!requested)requested=kind; // stop -> cancel cannot enqueue a second terminal native Task.
  clearTimer();deadline(RADIO_STT_DRAIN_TIMEOUT_MS);sendTerminal();return closed;
 };
 const cancel=()=>{cancelled=true;resolveStart(false);return terminate('abort')};
 return {
  text:()=>heard,
  /** true while this turn asked for (and kept) a recording. */
  recording:()=>recording,
  /** A native error ended this turn (not our own cancel). Its words, if any, are not a finished answer. */
  errored:()=>errored,
  /** A non-'no-speech' native error while recording: the recorder may be the cause, so the next turn goes without it. */
  failed:()=>failed,
  cancel,
  finish:async()=>{await terminate('stop');if(cancelled)throw new Error('취소했어요.');return heard.trim()},
  start:async():Promise<boolean>=>{
   if(cancelled)return false;
   if(attempted)throw new Error('새 연습에서 음성 인식을 다시 시작해 주세요.');
   attempted=true;
   if(owners.has(module))throw new Error(BUSY);
   if(!module.isRecognitionAvailable()||!module.supportsOnDeviceRecognition())throw new Error('이 기기에서 일본어 기기 내 음성 인식을 사용할 수 없어요.');
   const permission=await module.requestPermissionsAsync();
   if(cancelled)return false; // No native start: no abort, listeners or drain barrier.
   if(!permission.granted)throw new Error('마이크·음성 인식 권한이 필요해요. 취소하거나 설정에서 허용해 주세요.');
   if(owners.has(module))throw new Error(BUSY);
   lease={id:Symbol('radio-stt'),issued:false,acknowledged:false,ended:false,blocked:false};owners.set(module,lease);
   let state:string;
   try{state=await module.getStateAsync()}catch(e){release();throw e}
   if(cancelled||!owns())return false;
   if(state!=='inactive'){release();throw new Error(BUSY)}
   const starting=new Promise<boolean>((resolve,reject)=>{resolveStart=resolve;rejectStart=reject});
   listeners=[
    module.addListener('start',()=>{void (async()=>{
     if(!owns()||lease!.ended)return;
     let actual:string;try{actual=await module.getStateAsync()}catch{quarantine();return}
     if(!owns()||lease!.ended)return;
     if(actual!=='recognizing'){quarantine();return}
     lease!.acknowledged=true;
     if(cancelled||requested){clearTimer();deadline(RADIO_STT_DRAIN_TIMEOUT_MS);sendTerminal();return}
     clearTimer();resolveStart(true);
    })()}),
    module.addListener('result',event=>{if(!owns()||cancelled||requested||!lease!.acknowledged||lease!.ended)return;heard=event.results[0]?.transcript?.trim()??'';onText(heard)}),
    module.addListener('error',event=>{
     if(!owns()||lease!.ended)return;
     if(!requested)requested='native';
     if(!cancelled&&event.error!=='aborted'){errored=true;if(recording&&event.error!=='no-speech')failed=true}
     const message=event.error==='no-speech'?'들린 말이 없어요. 다시 시도해 주세요.':'음성 인식을 마쳤어요. 권한과 일본어 기기 내 인식 지원을 확인해 주세요.';
     if(!cancelled)onError(message);
     rejectStart(new Error(message));clearTimer();deadline(RADIO_STT_DRAIN_TIMEOUT_MS);
     // A global error is not permission to abort another/native owner. Await its terminal end.
    }),
    module.addListener('end',()=>{void (async()=>{
     if(!owns())return;lease!.ended=true;clearTimer();deadline(RADIO_STT_DRAIN_TIMEOUT_MS);
     let actual:string;try{actual=await module.getStateAsync()}catch{quarantine();return}
     if(!owns())return;
     if(actual!=='inactive'){quarantine();return}
     if(!lease!.acknowledged&&!cancelled)rejectStart(new Error('음성 인식이 시작 전에 종료됐어요.'));
     if(!cancelled)onEnd();
     release();
    })()}),
    // iOS reports a persisted turn's file (audioend) before the terminal 'end', so the caller holds the uri before finish() resolves.
    ...(recording?[module.addListener('audioend',event=>{const uri=(event as {uri?:unknown})?.uri;if(typeof uri==='string'&&uri)options.onAudio?.(uri)})]:[]),
   ];
   lease.issued=true;deadline(RADIO_STT_START_TIMEOUT_MS);
   const base={lang,interimResults:true,continuous:false,requiresOnDeviceRecognition:true,iosCategory:{category:'playAndRecord' as const,categoryOptions:['defaultToSpeaker' as const,'allowBluetooth' as const],mode:'default' as const}};
   const plain=()=>{try{module.start({...base,recordingOptions:{persist:false}})}catch{quarantine()}};
   if(!recording)plain();
   else try{module.start({...base,recordingOptions:{persist:true,outputSampleRate:SPEAKING_SAMPLE_RATE,outputEncoding:'pcmFormatInt16'}})}catch{recording=false;plain()} // speaking still works without the recording
   return starting;
  },
 };
}
export type RadioSpeechSession=ReturnType<typeof createRadioSpeechSession>;
