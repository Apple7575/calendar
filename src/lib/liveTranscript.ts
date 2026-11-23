/**
 * Listening for longer than Apple allows. SFSpeechRecognizer stops any task after about a minute, so a three-minute
 * answer runs as several tasks. This starts the next one when one ends and joins what they heard.
 */
const join=(a:string,b:string)=>a+(a&&b?' ':'')+b;
export function liveTranscript(){
 let kept='',partial='';
 return {
  heard(text:string,isFinal:boolean){if(isFinal){kept=join(kept,text);partial=''}else partial=text},
  /** A task ended. What it was still unsure of is all there will ever be of those words. */
  cut(){kept=join(kept,partial);partial=''},
  text:()=>join(kept,partial).trim(),
 };
}

/** v1 default. BL-33 v2 passes restartMs 0 (speechOptions.ts RESTART_MS). */
const RESTART_MS=300,STOP_WAIT_MS=800,EMPTY_RESTARTS=3;
const FATAL=new Set(['not-allowed','service-not-allowed','language-not-supported']);
type Listener={remove?:()=>void};
export type ContinuousOptions={start:()=>void;stop:()=>void;on:(name:string,fn:(event:any)=>void)=>Listener;onText:(text:string)=>void;onStopped:(reason:'denied'|'silent'|'failed')=>void;restartMs?:number;now?:()=>number};
/** BL-33: how long the microphone was deaf between one task and the next ('end' → next 'audiostart'), to compare settings on the phone. */
export type ListenStats={restarts:number;gapsMs:number[];firstAudioMs:number|null;seconds:number};
export function continuousListen({start,stop,on,onText,onStopped,restartMs=RESTART_MS,now=Date.now}:ContinuousOptions){
 const transcript=liveTranscript(),startedAt=now();
 let restarts=0,endedAt:number|null=null,firstAudioMs:number|null=null,stoppedAt:number|null=null;
 const gapsMs:number[]=[],audio:string[]=[];
 const stats=():ListenStats=>({restarts,gapsMs:[...gapsMs],firstAudioMs,seconds:Math.max(0,((stoppedAt??now())-startedAt)/1000)});
 let stopping=false,finished=false,fatal=false,empty=0,restart:ReturnType<typeof setTimeout>|undefined,release:(()=>void)|undefined;
 const finish=()=>{if(finished)return;finished=true;if(restart)clearTimeout(restart);listeners.forEach(l=>l?.remove?.());release?.()};
 const give=(reason:'denied'|'silent'|'failed')=>{stoppedAt??=now();finish();onStopped(reason)};
 const listeners=[
  on('result',e=>{
   // Recognition results are alternatives for the same speech segment.
   const text:string=e?.results?.[0]?.transcript??'';
   if(text)empty=0;
   transcript.heard(text,!!e?.isFinal);
   if(!stopping)onText(transcript.text());
  }),
  on('audioend',e=>{if(typeof e?.uri==='string'&&e.uri)audio.push(e.uri)}),
  on('error',e=>{if(FATAL.has(e?.error))fatal=true}),
  on('audiostart',()=>{
   const t=now();
   if(firstAudioMs===null)firstAudioMs=t-startedAt;
   if(endedAt!==null){gapsMs.push(t-endedAt);endedAt=null}
  }),
  on('end',()=>{
   transcript.cut();
   if(stopping){finish();return}
   endedAt=now();
   if(fatal){give('denied');return}
   empty+=1;
   if(empty>EMPTY_RESTARTS){give('silent');return}
   restart=setTimeout(()=>{restarts+=1;try{start()}catch{give('failed')}},restartMs);
  }),
 ];
 start();
 return {
  text:transcript.text,
  /** Files saved by the finished tasks, in order (only when recording was asked for). Read after stop() resolves. */
  audioUris:()=>[...audio],
  stats,
  /** Waits briefly for the last final result, since iOS only firms up the words after stopping. */
  stop():Promise<string>{
   if(restart)clearTimeout(restart);
   stoppedAt??=now();
   if(finished)return Promise.resolve(transcript.text());
   stopping=true;
   try{stop()}catch{}
   return new Promise(resolve=>{
    const wait=setTimeout(()=>{transcript.cut();finish()},STOP_WAIT_MS);
    release=()=>{clearTimeout(wait);resolve(transcript.text())};
   });
  },
 };
}
