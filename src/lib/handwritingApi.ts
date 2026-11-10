import {supabase} from './supabase';
import {validateHandwritingAnalysis} from './handwriting';
/** The server gives OpenAI 90 seconds and then answers with its own message, so the app waits a little longer than that. */
export const HANDWRITING_TIMEOUT_MS=105000;
const stopped=(name:string,message:string)=>Object.assign(new Error(message),{name});
async function request(base64:string,signal:AbortSignal){
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||!user)throw new Error('공부 사진을 읽으려면 계정에 로그인해 주세요.');
 const {data,error}=await supabase.functions.invoke('handwriting-study',{body:{image:base64},signal});
 if(error){let message=error.context?.status===404?'사진 인식 서버가 아직 연결되지 않았어요. 서버 배포 후 다시 시도해 주세요.':'사진을 읽지 못했어요. 연결을 확인하고 다시 시도해 주세요.';try{const body=await error.context?.json();if(typeof body?.message==='string')message=body.message;}catch{}throw new Error(message);}
 return {analysis:validateHandwritingAnalysis(data?.analysis),ownerId:user.id};
}
/**
 * The login check and the token refresh inside invoke cannot take a stop signal, so the wait is raced against the limit
 * rather than relying on the request to stop. A timeout rejects with name TimeoutError, a cancel with AbortError.
 */
export function recognizeHandwriting(base64:string,signal?:AbortSignal){
 const inner=new AbortController();
 let release=()=>{};
 const limit=new Promise<never>((_,reject)=>{
  const giveUp=(error:Error)=>{inner.abort();reject(error);};
  const cancelled=()=>giveUp(stopped('AbortError','읽기를 취소했어요.'));
  const timer=setTimeout(()=>giveUp(stopped('TimeoutError','읽는 데 너무 오래 걸려서 멈췄어요. 사진은 그대로 있어요. 인터넷 연결을 확인하고 다시 시도해 주세요.')),HANDWRITING_TIMEOUT_MS);
  release=()=>{clearTimeout(timer);signal?.removeEventListener('abort',cancelled);};
  if(signal?.aborted)cancelled();else signal?.addEventListener('abort',cancelled,{once:true});
 });
 return Promise.race([request(base64,inner.signal),limit]).finally(release);
}
