/**
 * 녹화하면서 목소리 듣기(프롬프터 따라가기·돌아보기 숫자). 기기 안에서만: 녹음 파일을 남기지 않고(recordingOptions 없음)
 * 서버로 보내지 않는다. 카메라 녹화와 마이크를 같이 쓰므로 오디오 세션은 playAndRecord + videoRecording 모드,
 * mixWithOthers로 카메라 녹음과 섞는다(실기기 확인 필요).
 * 실패·끝남은 onFail로 알린다. 화면은 그때 시간에 맞춰 넘기기로 바꾼다.
 */
import type {HeardSegment} from './creatorModel';

type Module=typeof import('expo-speech-recognition')['ExpoSpeechRecognitionModule'];
type Sub={remove:()=>void};

/** 이 빌드에 음성 인식 모듈이 있으면(Expo Go·웹 아님). */
export function creatorSpeechModule():Module|null{
 try{
  const {Platform}=require('react-native');if(Platform.OS!=='ios')return null;
  const Constants=require('expo-constants').default;if(Constants?.appOwnership==='expo')return null;
  return require('expo-speech-recognition').ExpoSpeechRecognitionModule??null;
 }catch{return null}
}

export type FollowStart={ok:true;onDevice:boolean}|{ok:false;reason:'unavailable'|'denied'|'failed';message:string};
export const FOLLOW_REASON={
 unavailable:'이 휴대폰에서 음성 인식을 쓸 수 없어서 시간에 맞춰 넘겨요.',
 denied:'음성 인식 권한이 없어서 시간에 맞춰 넘겨요. 설정에서 허용할 수 있어요.',
 failed:'목소리를 듣지 못해서 시간에 맞춰 넘겨요.',
 silent:'목소리가 들리지 않아서 시간에 맞춰 넘겨요.',
} as const;
const MAX_RESTARTS=3,STOP_WAIT_MS=900;

export function startOptions(onDevice:boolean){
 return {lang:'ko-KR',interimResults:true,continuous:true,requiresOnDeviceRecognition:onDevice,addsPunctuation:false,
  iosCategory:{category:'playAndRecord' as const,categoryOptions:['defaultToSpeaker' as const,'mixWithOthers' as const],mode:'videoRecording' as const}};
}

/**
 * startedAt: 녹화가 시작된 시각(ms). 조각 시각은 녹화 시작 기준으로 바꿔 둔다(작업이 다시 시작되면 0부터 다시 세므로).
 */
export function createFollowListener(module:Module,handlers:{onText:(text:string)=>void;onFail:(reason:'failed'|'silent')=>void},startedAt:number,now:()=>number=Date.now){
 let kept='',partial='',stopping=false,done=false,restarts=0,taskOffset=0,lastResultAt:number|null=null;
 const segments:HeardSegment[]=[];let subs:Sub[]=[],endWaiter:(()=>void)|null=null,restartTimer:ReturnType<typeof setTimeout>|undefined;
 let onDevice=false;
 const text=()=>[kept,partial].filter(Boolean).join(' ').trim();
 const cleanup=()=>{subs.forEach(s=>{try{s.remove()}catch{}});subs=[];if(restartTimer)clearTimeout(restartTimer)};
 const fail=(r:'failed'|'silent')=>{if(done||stopping)return;done=true;try{module.abort()}catch{}cleanup();handlers.onFail(r)};
 const begin=()=>{taskOffset=now()-startedAt;module.start(startOptions(onDevice))};
 return {
  text,
  segments:()=>[...segments],
  lastResultAt:()=>lastResultAt,
  failed:()=>done&&!stopping,
  async start():Promise<FollowStart>{
   try{if(!module.isRecognitionAvailable())return {ok:false,reason:'unavailable',message:FOLLOW_REASON.unavailable}}catch{return {ok:false,reason:'unavailable',message:FOLLOW_REASON.unavailable}}
   let perm:{granted:boolean};
   try{perm=await module.requestPermissionsAsync()}catch{return {ok:false,reason:'failed',message:FOLLOW_REASON.failed}}
   if(!perm.granted)return {ok:false,reason:'denied',message:FOLLOW_REASON.denied};
   try{onDevice=!!module.supportsOnDeviceRecognition()}catch{onDevice=false}
   subs=[
    module.addListener('audiostart',()=>{taskOffset=now()-startedAt}),
    module.addListener('result',(e:any)=>{
     if(done)return;
     const r=e?.results?.[0],t=typeof r?.transcript==='string'?r.transcript.trim():'';
     if(t)lastResultAt=now();
     if(e?.isFinal){
      if(t)kept=[kept,t].filter(Boolean).join(' ');partial='';
      for(const s of Array.isArray(r?.segments)?r.segments:[])
       if(typeof s?.segment==='string'&&s.segment.trim()&&Number.isFinite(s.startTimeMillis))
        segments.push({text:s.segment.trim(),startMs:taskOffset+s.startTimeMillis,endMs:taskOffset+(Number.isFinite(s.endTimeMillis)?s.endTimeMillis:s.startTimeMillis)});
     }else partial=t;
     if(!stopping)handlers.onText(text());
    }),
    module.addListener('error',(e:any)=>{
     if(stopping||done)return;
     if(e?.error==='no-speech'||e?.error==='aborted')return; // 'end'에서 다시 시작한다
     fail('failed');
    }),
    module.addListener('end',()=>{
     if(partial){kept=[kept,partial].filter(Boolean).join(' ');partial=''}
     if(stopping){endWaiter?.();return}
     if(done)return;
     if(restarts>=MAX_RESTARTS){fail('silent');return}
     restarts++;restartTimer=setTimeout(()=>{if(done||stopping)return;try{begin()}catch{fail('failed')}},300);
    }),
   ];
   try{begin()}catch{cleanup();return {ok:false,reason:'failed',message:FOLLOW_REASON.failed}}
   return {ok:true,onDevice};
  },
  /** 마지막 확정 결과를 잠깐 기다렸다가 듣기를 끝낸다. */
  async stop():Promise<{text:string;segments:HeardSegment[]}>{
   if(done&&!stopping){return {text:text(),segments:[...segments]}}
   stopping=true;if(restartTimer)clearTimeout(restartTimer);
   await new Promise<void>(resolve=>{const t=setTimeout(resolve,STOP_WAIT_MS);endWaiter=()=>{clearTimeout(t);resolve()};try{module.stop()}catch{resolve()}});
   done=true;cleanup();
   return {text:text(),segments:[...segments]};
  },
  /** 처음부터 다시: 소리 없이 끝낸다. */
  cancel(){stopping=true;done=true;try{module.abort()}catch{}cleanup()},
 };
}
export type FollowListener=ReturnType<typeof createFollowListener>;
