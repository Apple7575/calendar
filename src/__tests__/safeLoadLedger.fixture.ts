import {addDeck,emptyData,routineDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {claimFocusPlan} from '../lib/focusRamp';
import {acceptHandwriting,settleHandwritingRewards} from '../lib/handwriting';
import {skipBookBreak,startBookTimer,takeEarnedBreak} from '../lib/bookStudy';
import {PROPOSED_MONEY_RATES,reconcileMoneyRewards,recordMoneyExpense,refundMoneyExpense,startMoneyRewards} from '../lib/moneyRewards';
const user='00000000-0000-4000-8000-000000000000',subject='수능',sec=1000,min=60*sec;
const text=(n:number,seed:string)=>Array.from({length:n},(_,i)=>String.fromCharCode(seed.charCodeAt(0)+i)).join('');
const analysis=(chars:number,seed:string)=>({lines:[text(chars,seed)],languages:['ko' as const],quality:'readable' as const,message:''});
let photos=0;
const hash=()=>(++photos).toString(16).padStart(64,'0');

/** One study day: a plan, a rest that pays stage 1, then several photos, the way the app saves them. */
function studyDay(d:RoutineData,day:number,photosToday:number){
 const at=new Date(2026,10,day,9).getTime();
 d=claimFocusPlan(d,`plan-${day}`,subject,'기출 1번',at);
 d=startBookTimer(d,`run-${day}`,subject,at,120,'output');
 d=reconcileMoneyRewards(d,takeEarnedBreak(d,at+120*sec),routineDay(new Date(at)),new Date(at+120*sec));
 d=skipBookBreak(d,d.bookTimer!.id,`run2-${day}`,at+3*min);
 for(let i=0;i<photosToday;i++){
  const when=at+(10+i*10)*min,id=`p-${day}-${i}`;
  d=reconcileMoneyRewards(d,settleHandwritingRewards(acceptHandwriting(d,id,hash(),subject,analysis(30+i,String.fromCharCode(0xAC00+photos*80)),new Date(when)),when),routineDay(new Date(when)),new Date(when));
 }
 return d;
}
export function record():RoutineData{
 photos=0;
 const start=new Date(2026,10,3,8);
 let d=startMoneyRewards(addDeck(emptyData(),'단어',[{front:'一',back:'1'},{front:'二',back:'2'}],'d'),routineDay(start),'w',PROPOSED_MONEY_RATES,start);
 d=studyDay(d,3,2);d=studyDay(d,4,4);d=studyDay(d,5,1);
 const k=routineDay(new Date(2026,10,5,12));
 d.reviewHistory=d.words.map((w,i)=>({id:`r${i}`,wordId:w.id,deckId:w.deckId,day:k,at:new Date(2026,10,5,12,i).toISOString(),grade:3,phase:'review',mode:'daily',seconds:5,completed:true,before:w.card,after:w.card}));
 d=refundMoneyExpense(recordMoneyExpense(d,'e1',1000,'간식',new Date(2026,10,5,13)),'e1',new Date(2026,10,5,14));
 d.bookSessions=[{id:'s1',subject,startedAt:'2026-11-05T01:00:00Z',completedAt:'2026-11-05T02:00:00Z',seconds:1500,note:'',next:''}];
 return JSON.parse(JSON.stringify(d));
}
export const rDay=(d:RoutineData)=>{const n=new Map<string,number>();for(const r of d.handwritingReceipts??[])n.set(r.day,(n.get(r.day)??0)+1);return [...n].sort((a,b)=>b[1]-a[1])[0][0];};
/** About the size of a real record: 9 study days with 21 photos, 3,000 words and 6,000 reviews. */
export function bigRecord():RoutineData{
 photos=0;
 const start=new Date(2026,10,1,8),rows=(n:string,k:number)=>Array.from({length:k},(_,i)=>({front:`${n}${i}`,back:'뜻'}));
 let d=startMoneyRewards(addDeck(addDeck(emptyData(),'가',rows('a',1500),'a'),'나',rows('b',1500),'b'),routineDay(start),'w',PROPOSED_MONEY_RATES,start);
 [2,4,1,3,2,3,2,2,2].forEach((n,i)=>{d=studyDay(d,1+i,n);});
 const k=routineDay(new Date(2026,10,9,12));
 d.reviewHistory=Array.from({length:6000},(_,i)=>{const w=d.words[i%d.words.length];return {id:`r${i}`,wordId:w.id,deckId:w.deckId,day:k,at:new Date(2026,10,9,12,0,i).toISOString(),grade:3 as const,phase:'review' as const,mode:'daily' as const,seconds:5,completed:true,before:w.card,after:w.card};});
 d=refundMoneyExpense(recordMoneyExpense(d,'e1',1000,'간식',new Date(2026,10,9,13)),'e1',new Date(2026,10,9,14));
 return JSON.parse(JSON.stringify(d));
}
