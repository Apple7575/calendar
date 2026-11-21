import {askLinkDigest,askVideoNotes} from './speakingApi';
import {setLinkSetDigest,type SpeakingLinkSet} from './speakingLinkSets';
import {fetchYouTubeTranscript,youtubeVideoId} from './youtubeTranscript';
import {DIGEST_MIN_SOURCE,type LinkDigest} from '../../supabase/functions/_shared/speakingDigest';

/** 서버가 아직 mode:'digest'를 모를 때(옛 버전). 질문 만들기·답하기에는 영향이 없다. */
export const DIGEST_NOT_READY='AI 정리는 아직 준비 중이에요. 질문에 답하기는 지금 쓸 수 있어요.';
export type MadeDigest={ok:true;digest:LinkDigest;thin:boolean}|{ok:false;message:string};

/** 정리를 만들 재료가 있는 묶음인지: 유튜브 링크가 있거나, 저장해 둔 짧은 요약이 있다. */
export const canMakeDigest=(set:SpeakingLinkSet)=>!!(set.url&&youtubeVideoId(set.url))||(set.context?.text.trim().length??0)>=DIGEST_MIN_SOURCE;

/**
 * 11/20 #5DSYE 저장된 링크 묶음(정리 없음)의 [AI 정리 만들기]: 원문 전체는 폰에 남기지 않았으므로 다시 구한다.
 * 유튜브면 자막을 다시 읽고, 자막이 없으면 AI가 영상을 본 노트(askVideoNotes)를 쓴다. 그래도 없으면(글 링크·영상을 못 봄) 저장해 둔 짧은 요약으로 만든다(thin).
 * 만든 정리는 그 묶음에 붙여 저장한다. AI 호출 1회(영상을 봐야 하면 2회).
 */
export async function makeSetDigest(day:string,set:SpeakingLinkSet):Promise<MadeDigest>{
 try{
  let source='',title=set.context?.title??set.title,thin=false;
  const id=set.url?youtubeVideoId(set.url):null;
  if(set.url&&id){
   const got=await fetchYouTubeTranscript(set.url);
   if(got.ok){source=got.text;title=got.title||title}
   else{
    try{const notes=await askVideoNotes(day,id);if(notes){source=notes.text;title=got.title||notes.title||title}}
    catch(e){if(!set.context)throw e}
   }
  }
  if(source.trim().length<DIGEST_MIN_SOURCE){source=set.context?.text??'';thin=true}
  if(source.trim().length<DIGEST_MIN_SOURCE)return {ok:false,message:'정리를 만들 내용이 이 폰에 남아 있지 않아요. 링크로 질문을 새로 만들면 정리도 같이 만들어져요.'};
  const digest=await askLinkDigest(day,{source,...(title?{title}:{})});
  if(!digest)return {ok:false,message:DIGEST_NOT_READY};
  if(!await setLinkSetDigest(set.id,digest))return {ok:false,message:'정리를 저장하지 못했어요. 다시 눌러 주세요.'};
  return {ok:true,digest,thin};
 }catch(e){return {ok:false,message:e instanceof Error?e.message:'정리를 만들지 못했어요. 잠시 뒤 다시 해 주세요.'}}
}
