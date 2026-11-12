import * as Speech from 'expo-speech';
import {Platform} from 'react-native';
type DeviceSpeech=Pick<typeof Speech,'stop'|'getAvailableVoicesAsync'|'speak'>;
type Events={onStart:()=>void;onDone:()=>void;onError:(message:string)=>void};

/** One practice sentence through installed Japanese system TTS. Never a generated/bundled original clip. */
export function createRadioSentenceReader(api:DeviceSpeech=Speech,supported=Platform.OS==='ios'){
 let epoch=0;
 return {
  stop:async()=>{epoch++;await api.stop()},
  read:async(text:string,events:Events)=>{
   if(!supported)throw new Error('한 문장 기기 읽기는 아이폰에서 사용할 수 있어요.');
   if(!text.trim())throw new Error('읽을 문장이 없어요.');
   const token=++epoch;await api.stop();if(token!==epoch)return;
   const voices=await api.getAvailableVoicesAsync();if(token!==epoch)return;
   const voice=voices.find(v=>v.language.replace('_','-').toLowerCase()==='ja-jp'&&v.identifier.startsWith('com.apple.'));
   if(!voice)throw new Error('사용 가능한 일본어 기기 목소리가 없어요. 원본 구간 듣기를 이용해 주세요.');
   api.speak(text,{language:'ja-JP',voice:voice.identifier,rate:1,useApplicationAudioSession:true,
    onStart:()=>{if(token===epoch)events.onStart()},
    onDone:()=>{if(token===epoch)events.onDone()},
    onStopped:()=>{if(token===epoch)events.onError('기기 읽기를 멈췄어요. 다시 시도해 주세요.')},
    onError:()=>{if(token===epoch)events.onError('일본어 기기 읽기를 시작하지 못했어요. 원본 구간 듣기를 이용해 주세요.')},
   });
  },
 };
}
