// 대표님 제보 재현(11/8, build54): 아침 +10, 단어 +45, 어제 빚 -60, 집중 5분 뒤 '공부 마치기' → 쓸 수 있는 시간 0분.
import {emptyData,earned,getDay,withDay} from '../lib/routineModel';
import {finishFocusRun,startBookTimer,takeEarnedBreak,skipBookBreak} from '../lib/bookStudy';
import {claimFocusPlan,focusRampStatus} from '../lib/focusRamp';
import {focusQuitPenalty,rewardSyncExtras,penaltyMinutesOnDay} from '../lib/focusPenalty';
import {startOutputStudy} from '../lib/handwriting';
import {timeWallet,walletRows} from '../lib/timeWallet';
import type {RoutineData} from '../lib/routineModel';
jest.mock('../lib/supabase',()=>({supabase:{}}));
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async()=>null,setItem:async()=>{}}}));
const at=new Date(2026,10,8,10).getTime(),s=(n:number)=>at+n*1000,subject='전기공사기사 실기',key='2026-11-08';
const base=():RoutineData=>withDay(emptyData(),key,d=>({...d,paid:{...d.paid,morning:10,words:45},morning:[true,true,true]}));
const run=()=>startBookTimer(startOutputStudy(claimFocusPlan(base(),'plan',subject,'기출 1번',at),'draft',subject,new Date(at)),'run',subject,at,120,'output');
/** 폰이 하는 계산(ScreenTimeStorage.netGranted): 보낸 보상 합 − 오늘 벌점 − 넘어온 빚. */
const phone=(d:RoutineData,debt=60)=>{const x=rewardSyncExtras(d,key,{supportsHandwritingRewards:true,supportsMinuteHandwriting:true,supportsPromiseRewards:true});const day=getDay(d,key);const paid=day.paid.morning+day.paid.words+(x.handwriting??0)+(x.promise??0);return {paid,penalty:x.penalty??0,granted:Math.max(0,paid-(x.penalty??0)-debt)};};

test('5 minutes straight, then finish: what the phone gets',()=>{
 const d=finishFocusRun(run(),s(300));
 const r={stage:focusRampStatus(run(),s(300)).required,penaltyAtFinish:focusQuitPenalty(run(),s(300)),earned:earned(getDay(d,key)),...phone(d)};
 expect(r.penaltyAtFinish).toBeNull(); // 5분이면 단계를 채워서 그만두기 벌점이 없다
 expect(r.granted).toBe(Math.max(0,r.paid-r.penalty-60));
});
test('rest at 2 minutes, back, study to 5 minutes total, then finish',()=>{
 let d=takeEarnedBreak(run(),s(120));
 d=skipBookBreak(d,'run','back',s(130));
 const before=d,penaltyAtFinish=focusQuitPenalty(before,s(310));
 d=finishFocusRun(d,s(310));
 const r={stage:focusRampStatus(before,s(310)).required,penaltyAtFinish,earned:earned(getDay(d,key)),penaltyDay:penaltyMinutesOnDay(d,key),...phone(d)};
 expect(r.penaltyAtFinish).toBeNull();expect(r.penaltyDay).toBe(0);
 expect(r.granted).toBe(Math.max(0,r.paid-r.penalty-60));
});
test('the wallet hides a granted balance while the first-study gate is unmet',()=>{
 const w=timeWallet(getDay(base(),key),key,{supported:true,authorized:true,enabled:true,rewardMode:true,day:key,grantedMinutes:2,consumedMinutes:0,morningComplete:true,priorityRequired:true,priorityComplete:false} as never);
 expect(w).toMatchObject({available:0,held:2,reason:'1순위 공부를 작게 시작하면 사용 가능'});
});
test('the list adds up to the total: every bonus in earned() has a row (rest stages and kept promises were missing)',()=>{
 const day=withDay(emptyData(),key,d=>({...d,paid:{morning:10,words:45,gym:10},bonus:{words:5,book:5,quick:2,order:60,freeStudy:5,handwriting:3,focusBreak:7,promise:10,speaking:5,content:60,reservation:5} as never,gradeBonus:{seconds:125,ids:['a','b']}})).days[key];
 const rows=walletRows(day,{penaltyMinutes:10,debtMinutes:60} as never);
 expect(rows.filter(([,n])=>n>0).reduce((a,[,n])=>a+n,0)).toBe(earned(day));
 expect(rows).toEqual(expect.arrayContaining([['집중 단계(휴식 때 받은 분)',7],['지킨 약속',10],['단어 좋음·쉬움',2],['오늘 벌점',-10],['어제에서 넘어온 부족분',-60]]));
});
/**
 * earned()가 읽는 칸을 소스에서 찾아 하나씩 채운다. 새 보상 칸이 earned에 더해지면(예: gradeBonus, bonus.recall)
 * 이 테스트가 그 칸을 찾아 넣고, walletRows에 줄이 없으면 합계가 어긋나서 깨진다.
 */
test('every field earned() reads has a row in the list (found from the source, so a new reward cannot be missed)',()=>{
 const fs=require('fs'),path=require('path'),lib=path.join(__dirname,'../lib');
 const files=fs.readdirSync(lib).filter((f:string)=>f.endsWith('.ts')).map((f:string)=>fs.readFileSync(path.join(lib,f),'utf8')).join('\n');
 const model=fs.readFileSync(path.join(lib,'routineModel.ts'),'utf8');
 const body=/export function earned\(day: Day\): number \{([\s\S]*?)\n?\}/.exec(model)![1];
 const bodies=[body];
 for(const name of new Set([...body.matchAll(/(\w+)\(day\)/g)].map(m=>m[1]))){
  const def=new RegExp('(?:export )?(?:const '+name+' *=|function '+name+' *[(])(.*)').exec(files);
  if(!def)throw new Error('earned() uses '+name+' but its source was not found');
  bodies.push(def[1]);
 }
 const paths=new Set<string>();
 for(const b of bodies)for(const m of b.matchAll(/day\??\.(\w+)\??\.(\w+)/g))paths.add(m[1]+'.'+m[2]);
 expect(paths.size).toBeGreaterThan(10);
 const blank=()=>JSON.parse(JSON.stringify(withDay(emptyData(),key,d=>({...d,paid:{morning:0,words:0,gym:0}})).days[key]));
 const put=(day:any,p:string,v:number)=>{const [a,b]=p.split('.');day[a]={...(day[a]??{}),[b]:v};};
 const full=blank();
 for(const p of paths){
  const v=[5,10,20,60,1,2,3].find(v=>{const d=blank();put(d,p,v);return earned(d)>0;});
  if(v===undefined)throw new Error('could not give '+p+' a value earned() counts');
  put(full,p,v);
 }
 const rows=walletRows(full,null);
 expect(rows.filter(([,n])=>n>0).reduce((a,[,n])=>a+n,0)).toBe(earned(full));
});
