import {emptyData,emptyDay} from '../lib/routineModel';
import type {RoutineData} from '../lib/routineModel';
import {PROPOSED_MONEY_RATES,reconcileMoneyRewards,startMoneyRewards,validateMoneyState} from '../lib/moneyRewards';

/**
 * S1-08 wallet follow-up (PM decision A): a new money entry's number came from the entry count, so after safe loading set
 * one line aside, the next entry could take the id of one already there. A taken number now moves on to the next free one.
 */
const K='2026-11-05',at=new Date(2026,10,5,12);
const order=(d:RoutineData,on:boolean):RoutineData=>({...d,days:{...d.days,[K]:{...emptyDay(),bonus:{order:on?60:0}}}});
const toggle=(d:RoutineData,on:boolean)=>reconcileMoneyRewards(d,order(d,on),K,at);

test('after a line is set aside, two new entries never reuse an id and the wallet still checks',()=>{
 let d=order(startMoneyRewards(emptyData(),K,'w',PROPOSED_MONEY_RATES,at),false);
 d=toggle(d,true);d=toggle(d,false);
 expect(d.money!.entries.map(e=>e.id)).toEqual([`order:${K}:1`,`order:${K}:2`]);
 // What safe loading leaves after setting the first entry aside.
 d={...d,money:{...d.money!,entries:d.money!.entries.slice(1)}};
 d=toggle(d,true);d=toggle(d,false);
 const ids=d.money!.entries.map(e=>e.id);
 expect(new Set(ids).size).toBe(ids.length);expect(ids).toHaveLength(3);
 expect(()=>validateMoneyState(d)).not.toThrow();
});
