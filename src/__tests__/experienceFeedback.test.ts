import {emptyData} from '../lib/routineModel';
import {newPenaltyReceipts,FeedbackController,type ExperienceEvent} from '../lib/experienceFeedback';
const at='2026-11-11T01:00:00.000Z',day='2026-11-11';
const focus=(minutes=10,won=1000)=>({...emptyData(),focusPenalties:[{id:'penalty:t',timerId:'t',at,day,minutes,won}]});
test('only newly saved ledger rows count; preview/total balance changes do not',()=>{
 const d=focus();expect(newPenaltyReceipts(emptyData(),d,'공부 마침')[0]).toMatchObject({minutes:10,won:0,reason:'공부 마침'});
 expect(newPenaltyReceipts(d,d,'재실행')).toEqual([]);
 expect(newPenaltyReceipts(emptyData(),emptyData(),'실패')).toEqual([]);
});
test('actual money adjustment is the source; 0 minutes or 0 won are honest',()=>{
 const d={...focus(0,1000),money:{entries:[{id:'penalty:t',kind:'adjustment',amount:-500,at,day}]} as any};
 expect(newPenaltyReceipts(emptyData(),d,'중단')[0]).toMatchObject({minutes:0,won:500});
 expect(newPenaltyReceipts(d,d,'중단')).toEqual([]);
 expect(newPenaltyReceipts(emptyData(),focus(0,0),'0')).toEqual([]);
});
test('emergency pending is unpaid; finish row uses its actual opened day and no duplicate money',()=>{
 const pending={...emptyData(),emergencyPending:{id:'e',at,reason:'급함',minutes:120,won:12000,order:3}};
 expect(newPenaltyReceipts(emptyData(),pending,'긴급')).toEqual([]);
 const next={...pending,emergencyUnlocks:[{...pending.emergencyPending,day:'2026-11-10',until:1}]};
 expect(newPenaltyReceipts(pending,next,'긴급')[0]).toMatchObject({minutes:120,won:0,day:'2026-11-10',source:'emergency'});
});
test('missed promise only, not kept or lost stake, and restore is silent without an explicit save request',()=>{
 const d={...emptyData(),dayPromises:{'2026-11-10':{startAt:'09:00',setAt:at,outcome:{status:'missed' as const,at,day,minutes:10,won:1000}}}};
 expect(newPenaltyReceipts(emptyData(),d,'약속 정산')).toHaveLength(1);
 expect(newPenaltyReceipts(d,d,'옛 기록')).toEqual([]);
 expect(newPenaltyReceipts(emptyData(),{...emptyData(),weeklyStakes:{week:{status:'lost'}}} as any,'예치금')).toEqual([]);
});
test('unreconstructable legacy ledger data cannot turn an already saved action into a UI extraction failure',()=>{
 const broken={...emptyData(),focusPenalties:[null]} as any;
 expect(()=>newPenaltyReceipts(broken,focus(),'기록 확인')).not.toThrow();
 expect(newPenaltyReceipts(broken,focus(),'기록 확인')).toEqual([]);
});
const event=(key='start'):ExperienceEvent=>({key,kind:'focus-start',title:'집중 시작',result:'계획 한 가지',detail:'함께 시작해요'});
test('one overlay, deduplication and blockers; dismiss never runs a domain write',()=>{
 const c=new FeedbackController();expect(c.show(event())).toBe(true);expect(c.show(event('second'))).toBe(false);
 c.dismiss();expect(c.show(event())).toBe(false);const release=c.block('legacy');expect(c.show(event('third'))).toBe(false);release();expect(c.show(event('third'))).toBe(true);
});
test('background clears pending/current and never replays them on foreground',()=>{
 const c=new FeedbackController();c.show(event());c.setForeground(false);expect(c.current).toBeNull();expect(c.show(event('bg'))).toBe(false);c.setForeground(true);expect(c.current).toBeNull();
});
