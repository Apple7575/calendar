import Constants from 'expo-constants';
import {supabase} from './supabase';
import {saveRemoteSwitches,switchKeys,type FeatureSwitches,type SwitchKey} from './featureSwitches';

/**
 * 원격 끄기 스위치 받기 (BL-25). Supabase feature_flags 표(읽기 전용, 대시보드에서만 바꿈)를 한 번 읽어 기기에 저장한다.
 * 적용은 다음 실행 때(featureSwitches). 3초 안에 답이 없거나 실패하면 아무것도 바꾸지 않는다(마지막에 받은 값이 그대로 남는다).
 * 표 모양: supabase/migrations/20261108000300_feature_flags.sql
 */
export type FlagRow={key:string;enabled:boolean;min_build:number|null;max_build:number|null};
const TIMEOUT_MS=3000;

/** 이 빌드에 해당하는 줄만, 아는 key만 남긴다. 빌드 번호를 모르면(웹 등) 빌드 조건이 있는 줄은 건너뛴다. */
export function remoteSwitchesFor(rows:unknown,build:number|null):Partial<FeatureSwitches>{
 if(!Array.isArray(rows))return {};
 const known=new Set<string>(switchKeys()),out:Partial<FeatureSwitches>={};
 for(const r of rows as Partial<FlagRow>[]){
  if(!r||typeof r.key!=='string'||!known.has(r.key)||typeof r.enabled!=='boolean')continue;
  const min=typeof r.min_build==='number'?r.min_build:null,max=typeof r.max_build==='number'?r.max_build:null;
  if((min!==null||max!==null)&&build===null)continue;
  if(min!==null&&build!==null&&build<min)continue;
  if(max!==null&&build!==null&&build>max)continue;
  if(!r.enabled)out[r.key as SwitchKey]=false;
 }
 return out;
}
export function installedBuild():number|null{
 const n=Number(Constants.platform?.ios?.buildNumber);
 return Number.isSafeInteger(n)&&n>0?n:null;
}
/** 앱이 열리고 로그인돼 있을 때 한 번 부른다. 실패는 조용히 무시한다. 받은 줄 수를 돌려준다(-1 = 못 받음). */
export async function refreshRemoteSwitches(build=installedBuild()):Promise<number>{
 let timer:ReturnType<typeof setTimeout>|undefined;
 try{
  const query=supabase.from('feature_flags').select('key,enabled,min_build,max_build');
  const timeout=new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('timeout')),TIMEOUT_MS);});
  const {data,error}=await Promise.race([query,timeout]) as {data:unknown;error:unknown};
  if(error||!Array.isArray(data))return -1;
  await saveRemoteSwitches(remoteSwitchesFor(data,build));
  return data.length;
 }catch{return -1;}
 finally{if(timer)clearTimeout(timer);}
}
