// 배움 링크 흐름: 저장 → (유튜브면) 자막 가져오기 → 분석. 탭과 상세 화면이 같은 진행 상태를 보도록 여기서 모은다.
// 진행 중 상태와 마지막 안내 문구는 메모리에만 둔다(앱을 다시 열면 '내용 필요'·'분석 전'에서 다시 시작).
import {analyzeLearnLink} from './learnLinkAI';
import {applyAnalysis,createLink,normalizeUrl,updateLink,type LearnLink} from './learnLinks';
import {learnLinks,loadLearnLinks,updateLearnLinks} from './learnLinksStore';
import {fetchYouTubeTranscript} from './youtubeTranscript';

export type LearnBusy='fetching'|'analyzing';
type FlowState={busy:Record<string,LearnBusy>;notes:Record<string,string>};
let state:FlowState={busy:{},notes:{}};
const listeners=new Set<()=>void>();
const set=(change:(s:FlowState)=>FlowState)=>{state=change(state);listeners.forEach(fn=>fn());};
export const learnFlowState=()=>state;
export function subscribeLearnFlow(fn:()=>void){listeners.add(fn);return()=>{listeners.delete(fn);};}
const setBusy=(id:string,busy:LearnBusy|null)=>set(s=>{const next={...s.busy};if(busy)next[id]=busy;else delete next[id];return {...s,busy:next};});
export const setLearnNote=(id:string,note:string|null)=>set(s=>{const next={...s.notes};if(note)next[id]=note;else delete next[id];return {...s,notes:next};});
export function resetLearnFlowForTest(){state={busy:{},notes:{}};}

export const NOTE={
 noCaptions:'자막을 찾지 못했어요. 기억나는 내용을 붙여 넣어 주세요.',
 network:'영상을 불러오지 못했어요. 내용을 붙여 넣어도 돼요.',
 badUrl:'링크 주소를 확인해 주세요.',
} as const;

const find=(id:string)=>learnLinks().find(link=>link.id===id);

/** 링크를 저장하고 id를 돌려준다. 같은 주소가 이미 있으면 그 id. 유튜브면 뒤에서 자막·분석을 시작한다. */
export async function saveLearnLink(input:string,now=new Date()):Promise<{id:string;existed:boolean}>{
 const url=normalizeUrl(input);
 if(!url)throw new Error(NOTE.badUrl);
 const list=await loadLearnLinks();
 const same=list.find(link=>link.url===url);
 if(same)return {id:same.id,existed:true};
 const link=createLink(url,now);
 await updateLearnLinks(items=>[link,...items]);
 if(link.source==='youtube')void processLearnLink(link.id);
 return {id:link.id,existed:false};
}

/** 유튜브 자막을 가져와 글로 둔다. 성공하면 true. 실패하면 붙여 넣기 안내를 남긴다. */
export async function fetchTranscriptFor(id:string,fetchFn?:Parameters<typeof fetchYouTubeTranscript>[1]):Promise<boolean>{
 const link=find(id);
 if(!link||link.source!=='youtube'||state.busy[id])return false;
 setBusy(id,'fetching');setLearnNote(id,null);
 try{
  const result=await fetchYouTubeTranscript(link.url,fetchFn);
  if(!result.ok){
   if(result.title)await updateLearnLinks(items=>updateLink(items,id,l=>l.title==='유튜브 영상'?{...l,title:result.title!}:l));
   setLearnNote(id,result.reason==='network'?NOTE.network:NOTE.noCaptions);
   return false;
  }
  await updateLearnLinks(items=>updateLink(items,id,l=>({...l,sourceText:result.text,textFrom:'transcript',...(l.title==='유튜브 영상'&&result.title?{title:result.title.slice(0,120)}:{})})));
  return true;
 }catch{setLearnNote(id,NOTE.network);return false;}
 finally{setBusy(id,null);}
}

/** 지금 글로 행동·카드를 만든다. 성공하면 true. 실패하면 이유를 남긴다. */
export async function analyzeFor(id:string,now=new Date()):Promise<boolean>{
 const link=find(id);
 if(!link?.sourceText?.trim()||state.busy[id])return false;
 setBusy(id,'analyzing');setLearnNote(id,null);
 try{
  const analysis=await analyzeLearnLink(link.title,link.sourceText);
  await updateLearnLinks(items=>updateLink(items,id,l=>applyAnalysis(l,analysis,now)));
  return true;
 }catch(e){setLearnNote(id,e instanceof Error?e.message:'정리하지 못했어요. 잠시 뒤 다시 해 주세요.');return false;}
 finally{setBusy(id,null);}
}

/** 붙여 넣은 글을 두고 바로 분석한다. */
export async function pasteAndAnalyze(id:string,text:string,now=new Date()):Promise<boolean>{
 const body=text.trim();
 if(!body){setLearnNote(id,'붙여 넣을 내용을 적어 주세요.');return false;}
 await updateLearnLinks(items=>updateLink(items,id,l=>({...l,sourceText:body,textFrom:'paste'})));
 return analyzeFor(id,now);
}

/** 저장 직후 흐름: 글이 없으면(유튜브) 자막부터, 글이 있으면 분석. */
export async function processLearnLink(id:string):Promise<void>{
 const link:LearnLink|undefined=find(id);
 if(!link||link.analyzedAt)return;
 if(!link.sourceText&&!(await fetchTranscriptFor(id)))return;
 await analyzeFor(id);
}
