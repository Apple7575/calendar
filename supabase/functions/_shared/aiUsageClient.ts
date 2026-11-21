// BL-22: Deno 쪽 연결. 집계 함수는 service_role만 부를 수 있어서 service 키로 부른다(키는 Supabase가 함수 환경에 넣는다).
import {createClient} from 'npm:@supabase/supabase-js@2.110.1';
import {startMeter,type Meter,type Rpc} from './aiUsage.ts';

function usageRpc():Rpc{
 const url=Deno.env.get('SUPABASE_URL'),key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
 if(!url||!key)return async()=>({data:null,error:'usage_not_configured'});
 const db=createClient(url,key,{auth:{persistSession:false}});
 return (fn,args)=>db.rpc(fn,args);
}

/** checkAllowList=false: AI가 아닌 함수(google-token-refresh)는 횟수만 세고 허용 목록으로 막지 않는다(Ian 리뷰 B). */
export function meterFor(userId:string,fn:string,{checkAllowList=true,hardLimit}:{checkAllowList?:boolean;hardLimit?:number}={}):Promise<Meter>{
 return startMeter(usageRpc(),userId,fn,{allowList:checkAllowList?Deno.env.get('ALLOWED_USER_IDS'):undefined,hardLimit});
}
