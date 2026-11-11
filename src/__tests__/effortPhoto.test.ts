import {emptyData,getDay,routineDay,withDay} from '../lib/routineModel';
import {beginEffortPhoto,settleEffortPhoto,cancelEffortPhoto,effortPhotoMinutes,recoverEffortPhotos,validateEffortPhotos} from '../lib/effortPhoto';
import {rewardSyncExtras} from '../lib/focusPenalty';
import {openSavedData} from '../lib/safeLoad';
import {walletRows} from '../lib/timeWallet';
import {earned} from '../lib/routineModel';
import {startMoneyRewards,PROPOSED_MONEY_RATES,reconcileMoneyRewards} from '../lib/moneyRewards';

const now=new Date(2026,10,11,10).getTime(),day=routineDay(new Date(now));
const request=(id='one',before='a',after='b')=>({id,day,beforeHash:before.repeat(64),afterHash:after.repeat(64)});
const start=(data=emptyData(),id='one',before='a',after='b')=>beginEffortPhoto(data,request(id,before,after),now);
const settle=(data:ReturnType<typeof emptyData>,id='one',stage:unknown='partial',at=now)=>settleEffortPhoto(data,{id,stage},at);

test('partial 5 → completed difference 5; morning reward and money stay independent (#69)',()=>{
 const initial=withDay(emptyData(),day,d=>({...d,paid:{...d.paid,morning:10}}));
 let d=settle(start(initial));
 expect(effortPhotoMinutes(d,day)).toBe(5);
 d=settle(start(d,'two','c','d'),'two','complete');
 expect(effortPhotoMinutes(d,day)).toBe(10);
 expect(d.effortPhotos!.attempts.map(r=>r.minutes)).toEqual([5,5]);
 expect(getDay(d,day).paid.morning).toBe(10);
 expect(d.money).toEqual(initial.money);
 expect(rewardSyncExtras(d,day,{supportsHandwritingRewards:true,supportsMinuteHandwriting:true}).handwriting).toBe(10);
 expect(()=>start(d,'three','e','f')).toThrow();
});
test('completed directly pays 10, repeat and delayed responses never pay again after reload',()=>{
 const d=settle(start(),'one','complete'),reloaded=openSavedData(JSON.parse(JSON.stringify(d)));
 expect(effortPhotoMinutes(reloaded,day)).toBe(10);
 expect(settle(reloaded,'one','complete')).toEqual(reloaded);
});
test('same image in a pair, reused images across attempts and across days are rejected',()=>{
 expect(()=>start(emptyData(),'one','a','a')).toThrow();
 const d=settle(start());
 expect(()=>start(d,'two','c','b')).toThrow();
 expect(()=>beginEffortPhoto(d,{...request('two','b','c'),day:'2026-11-12'},now+86400000)).toThrow();
});
test('concurrent attempts are blocked; canceled and previous-day responses pay nothing',()=>{
 const d=start();
 expect(()=>start(d,'two','c','d')).toThrow();
 expect(effortPhotoMinutes(settle(cancelEffortPhoto(d,'one'),'one','complete'),day)).toBe(0);
 expect(effortPhotoMinutes(settle(d,'one','complete',now+86400000),day)).toBe(0);
 expect(settle(d,'unknown','complete')).toEqual(d);
});
test.each(['retake','unknown',null,10,{minutes:100}])('uncertain or invalid response %p pays zero without penalty',stage=>{
 const d=settle(start(),'one',stage);
 expect(effortPhotoMinutes(d,day)).toBe(0);
 expect(d.focusPenalties).toBeUndefined();
 expect(d.money).toBeUndefined();
});
test('a second partial pays zero and unknown response fields cannot mint minutes',()=>{
 const d=settle(start());
 expect(effortPhotoMinutes(settle(start(d,'two','c','d'),'two','partial'),day)).toBe(5);
});
test('broken or set-aside deduplication history fails closed',()=>{
 expect(()=>start({...emptyData(),effortPhotos:{attempts:null}} as any)).toThrow();
 expect(()=>start({...emptyData(),setAside:[{at:'',where:'effortPhotos',value:{}}]})).toThrow();
});
test('relaunch releases an abandoned pending slot, keeping its hashes and rejecting its late response',()=>{
 const reopened=recoverEffortPhotos(JSON.parse(JSON.stringify(start())));
 expect(effortPhotoMinutes(settle(reopened,'one','complete'),day)).toBe(0);
 expect(()=>start(reopened,'two','c','d')).not.toThrow();
 expect(()=>start(reopened,'two','a','d')).toThrow();
});
test('wallet lists the cleaning minutes separately and matches its total',()=>{
 const d=settle(start(),'one','complete'),today=getDay(d,day),rows=walletRows(today,null);
 expect(rows).toContainEqual(['청소 전후 사진',10]);
 expect(rows.reduce((n,[,v])=>n+v,0)).toBe(earned(today));
});
test('an active money wallet gets no cleaning-photo cash entries',()=>{
 const d=startMoneyRewards(emptyData(),day,'wallet',PROPOSED_MONEY_RATES,new Date(now));
 const result=reconcileMoneyRewards(d,settle(start(d),'one','complete'),day,new Date(now));
 expect(result.money!.entries).toEqual(d.money!.entries);
});
test('tampered partial payout and a second partial payout are refused on load',()=>{
 const d=settle(start());
 const row=d.effortPhotos!.attempts[0];
 expect(()=>validateEffortPhotos({attempts:[{...row,minutes:10}]})).toThrow();
 expect(()=>validateEffortPhotos({attempts:[row,{...row,...request('two','c','d')}]})).toThrow();
});
