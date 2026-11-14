// 구글 access token 받기: google-token-refresh와 video-curate가 같이 쓴다.
// import 없이 짜서 jest가 응답 읽기(accessTokenFrom·isInvalidGrant)를 시험한다. Deno 환경값은 함수 안에서만 읽는다.
// invalid_grant 때 google_tokens 행을 지우는 일은 google-token-refresh에만 있다(여기서는 지우지 않는다).

export const GOOGLE_TOKEN_URL='https://oauth2.googleapis.com/token';

export type TokenReply={httpOk:boolean;body:Record<string,unknown>};

const env=(k:string):string|undefined=>(globalThis as {Deno?:{env:{get(k:string):string|undefined}}}).Deno?.env.get(k);

/** 성공 응답의 access token, 없으면 null. */
export function accessTokenFrom(reply:TokenReply):string|null{
 const t=reply.body?.access_token;
 return reply.httpOk&&typeof t==='string'&&t.length>0?t:null;
}

/** 사용자가 권한을 회수한 경우 등: 다시 연결해야 한다. */
export function isInvalidGrant(reply:TokenReply):boolean{
 return !reply.httpOk&&reply.body?.error==='invalid_grant';
}

/** refresh token → 구글 token endpoint. 응답 본문은 그대로 돌려준다(google-token-refresh가 예전과 같은 응답을 만들도록). */
export async function requestGoogleToken(refreshToken:string,clientId:string,clientSecret:string):Promise<TokenReply>{
 const res=await fetch(GOOGLE_TOKEN_URL,{
  method:'POST',
  headers:{'Content-Type':'application/x-www-form-urlencoded'},
  body:new URLSearchParams({client_id:clientId,client_secret:clientSecret,refresh_token:refreshToken,grant_type:'refresh_token'}),
 });
 const body=await res.json();
 return {httpOk:res.ok,body:body&&typeof body==='object'?body as Record<string,unknown>:{}};
}

/** 서버 안에서(service role client) 사용자의 access token을 받는다. 어떤 이유든 못 받으면 google_not_linked. */
// deno-lint-ignore no-explicit-any
export async function accessTokenFor(admin:{from:(table:string)=>any},userId:string):Promise<string>{
 const fail=()=>new Error('google_not_linked');
 const {data:row,error}=await admin.from('google_tokens').select('refresh_token').eq('user_id',userId).maybeSingle();
 if(error||!row||typeof row.refresh_token!=='string')throw fail();
 const clientId=env('GOOGLE_CLIENT_ID'),clientSecret=env('GOOGLE_CLIENT_SECRET');
 if(!clientId||!clientSecret)throw fail();
 let reply:TokenReply;
 try{reply=await requestGoogleToken(row.refresh_token,clientId,clientSecret);}catch{throw fail();}
 const token=accessTokenFrom(reply);
 if(!token)throw fail();
 return token;
}
