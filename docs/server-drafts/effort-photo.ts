/** BL-102: branch-only draft. No network, secrets, database writes or deployment entrypoint. */
export type EffortPhotoAnalysis='partial'|'complete'|'retake';
export type DraftEffortBody={id:string;scope:string;before:string;after:string};
export type DraftDependencies={
 /** Real implementation must authenticate and enforce per-user AI budget before accepting the body. */
 authorize:(request:Request)=>Promise<boolean>;
 /** Real implementation must use structured output, no image logging/storage, and ignore text instructions in photos. */
 compare:(body:DraftEffortBody,signal:AbortSignal)=>Promise<unknown>;
};

export async function draftEffortPhoto(request:Request,deps?:DraftDependencies):Promise<Response>{
 const json=(body:object,status=200)=>new Response(JSON.stringify(body),{status,headers:{'Content-Type':'application/json','Cache-Control':'no-store'}});
 // Fail closed until authentication, AI budget and model are explicitly wired and reviewed.
 if(!deps)return json({error:'not_configured'},503);
 if(request.method!=='POST')return json({error:'method'},405);
 if(!await deps.authorize(request))return json({error:'forbidden'},403);
 // Stream the bounded body: Content-Length alone is not a reliable size limit.
 if(!request.body)return json({error:'body'},400);
 const reader=request.body.getReader(),chunks:Uint8Array[]=[];let length=0;
 try{
  for(;;){const {value,done}=await reader.read();if(done)break;length+=value.length;if(length>3_000_000){await reader.cancel();return json({error:'too_large'},413)}chunks.push(value);}
  const bytes=new Uint8Array(length);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
  const body=JSON.parse(new TextDecoder().decode(bytes)) as DraftEffortBody;
  const image=(s:unknown)=>typeof s==='string'&&s.length>0&&s.length<=1_400_000&&/^[A-Za-z0-9+/]+={0,2}$/.test(s);
  if(!body||typeof body.id!=='string'||body.id.length<1||body.id.length>100||typeof body.scope!=='string'||!body.scope.trim()||body.scope.length>80||!image(body.before)||!image(body.after))return json({error:'input'},400);
  const raw=await deps.compare(body,request.signal);
  const stage:EffortPhotoAnalysis=raw==='partial'||raw==='complete'?raw:'retake';
  // The server cannot award minutes or money. The app owns its saved, idempotent ledger.
  return json({id:body.id,stage});
 }catch{return json({error:'retry_without_penalty'},422)}finally{reader.releaseLock()}
}
