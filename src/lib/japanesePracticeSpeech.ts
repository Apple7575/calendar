import {isLiveSttAvailable,startContinuousLive} from './stt';

export type JapanesePracticeCapture={finish:()=>Promise<string>;cancel:()=>void};

export async function listenToJapanese(onText:(text:string)=>void,onEnd:(text:string,error?:string)=>void):Promise<JapanesePracticeCapture>{
 if(!isLiveSttAvailable())throw new Error('이 환경에서는 일본어 음성 인식을 시작할 수 없어요.');
 let latest='';
 const capture=await startContinuousLive(text=>{latest=text;onText(text)},reason=>{
  onEnd(latest,reason==='silent'&&!latest?'들린 말이 없어요. 다시 시도해 주세요.':reason!=='silent'?'일본어 음성 인식을 계속할 수 없어요.':undefined);
 },'ja-JP');
 return {finish:capture.stop,cancel:()=>{void capture.stop()}};
}
