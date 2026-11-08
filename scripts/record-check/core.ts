// 아이디어 #10 "새 빌드 기록 안전 검사 한 번에"(by sophie): 기록 하나를 이 코드로 열어 보고 숫자만 남긴다.
// 오래된 커밋에도 그대로 복사해 돌리므로, 오래 바뀌지 않은 함수만 쓴다(openSavedData·setAsideCount·earned·moneySummary·백업).
// 기록 원문(글·단어·제목)은 결과에 넣지 않는다. 오류도 이름과 앞 80자만.
import {openSavedData,setAsideCount} from '../../src/lib/safeLoad';
import {earned,getDay} from '../../src/lib/routineModel';
import type {RoutineData} from '../../src/lib/routineModel';
import {moneySummary} from '../../src/lib/moneyRewards';
import {makeBackup,validateBackup} from '../../src/lib/routineBackup';

export type CheckRow={
 name:string;
 opens:boolean;          // 열렸는가(앱이 기록을 못 여는 막힘이 없는가)
 error?:string;
 sameObject:boolean;     // 고칠 것 없이 그대로 열렸는가
 setAside:number;        // 열고 난 뒤 따로 둔 줄(전체)
 setAsideNew:number;     // 이번에 새로 따로 둔 줄
 setAsideKinds:Record<string,number>; // 새로 따로 둔 줄의 종류별 개수
 minutes:number|null;    // 받은 분 합계(모든 날)
 rawMinutes:number|null; // 열기 전 저장된 값으로 센 받은 분 합계
 balance:number|null;    // 돈 잔액
 rawBalance:number|null;
 reopenSame:boolean;     // 한 번 더 열어도 같은가(다음 실행에 더 빠지지 않는가)
 backupSame:boolean;     // 백업으로 만들고 다시 열어도 같은가
 ms:number;              // 여는 데 걸린 시간
};
export const FAKE_USER='00000000-0000-4000-8000-000000000000';
const clone=<T,>(v:T):T=>JSON.parse(JSON.stringify(v));
const short=(e:unknown)=>(e instanceof Error?`${e.name}: ${e.message}`:String(e)).replace(/\s+/g,' ').slice(0,80);
const attempt=<T,>(f:()=>T):T|null=>{try{return f();}catch{return null;}};
export const kindOf=(where:string)=>where.replace(/\[\d+\]/g,'[]').replace(/\.\d{4}-\d{2}-\d{2}/g,'.<day>');
export const minutesOf=(d:RoutineData)=>Object.keys(d.days??{}).reduce((n,k)=>n+earned(getDay(d,k)),0);
/** 백업 파일({schema,userId,data})이면 data를, 기록이면 그대로. */
export function recordOf(input:unknown):RoutineData{const v=input as {schema?:unknown;data?:unknown};return (v&&typeof v==='object'&&typeof v.schema==='string'&&v.data?v.data:input) as RoutineData;}

export function checkRecord(name:string,input:unknown,now:Date):CheckRow{
 const raw=recordOf(input);
 const before=attempt(()=>setAsideCount(raw))??0;
 const rawMinutes=attempt(()=>minutesOf(raw)),rawBalance=attempt(()=>moneySummary(raw).balance);
 const empty={sameObject:false,setAside:0,setAsideNew:0,setAsideKinds:{},minutes:null,balance:null,reopenSame:false,backupSame:false};
 const copy=clone(raw),t=Date.now();
 let opened:RoutineData;
 try{opened=openSavedData(copy,now);}catch(e){return {name,opens:false,error:short(e),...empty,rawMinutes,rawBalance,ms:Date.now()-t};}
 const ms=Date.now()-t,after=setAsideCount(opened),kinds:Record<string,number>={};
 for(const row of (opened.setAside??[]).slice(before)){const k=kindOf(typeof row?.where==='string'?row.where:'?');kinds[k]=(kinds[k]??0)+1;}
 const text=JSON.stringify(opened);
 const reopenSame=attempt(()=>JSON.stringify(openSavedData(clone(opened),now))===text)??false;
 const backupSame=attempt(()=>JSON.stringify(openSavedData(validateBackup(clone(makeBackup(opened,FAKE_USER)),FAKE_USER).data,now))===text)??false;
 return {name,opens:true,sameObject:opened===copy,setAside:after,setAsideNew:after-before,setAsideKinds:kinds,minutes:attempt(()=>minutesOf(opened)),rawMinutes,balance:attempt(()=>moneySummary(opened).balance),rawBalance,reopenSame,backupSame,ms};
}
