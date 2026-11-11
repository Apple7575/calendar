/** Future out-of-bundle media contract. No network implementation or real server in BL-124. */
export type RadioDownloadPlan={episodeId:string;url:string;mock:boolean;durationSeconds:number;bytes:number;sha256:string};
export const radioDownloadPlan=(episodeId:string):RadioDownloadPlan=>({episodeId,url:`https://radio.invalid/${encodeURIComponent(episodeId)}/v1/audio.m4a`,mock:true,durationSeconds:1800,bytes:0,sha256:''});
export type DownloadResult={status:'unavailable'}|{status:'failed'}|{status:'ready';uri:string};
export type RadioTransport=(plan:RadioDownloadPlan)=>Promise<{uri:string;bytes:number;sha256:string}>;
/** Transport stages into a temporary file. A verified file alone becomes playable; failed/partial files never do. */
export async function downloadEpisode(plan:RadioDownloadPlan,transport:RadioTransport):Promise<DownloadResult>{
 if(plan.mock||plan.url.startsWith('https://radio.invalid/'))return {status:'unavailable'};
 if(!plan.url.startsWith('https://')||plan.bytes<=0||!/^[a-f0-9]{64}$/.test(plan.sha256))return {status:'failed'};
 try{const file=await transport(plan);
  return file.uri.startsWith('file://')&&file.bytes===plan.bytes&&file.sha256===plan.sha256?{status:'ready',uri:file.uri}:{status:'failed'};
 }catch{return {status:'failed'};}
}
