import {emptyData} from '../lib/routineModel';
import {pastPenaltyDays,walletPenaltyDetails} from '../lib/walletPenaltyDetails';
import React from 'react';
import {carryText,WalletPenaltyDetails} from '../features/routine/WalletPenaltyDetails';
jest.mock('../features/routine/ui',()=>{const React=require('react'),{Text,View}=require('react-native');return {Copy:({children}:any)=>React.createElement(Text,null,children),CardView:({children}:any)=>React.createElement(View,null,children)}});
const day='2026-11-11',at='2026-11-11T10:00:00+09:00';
const record=()=>({...emptyData(),focusPenalties:[{id:'penalty:a',timerId:'a',day,at,minutes:10,won:500}],emergencyUnlocks:[{id:'b',at,day,until:0,reason:'',minutes:30,won:0,order:1}],dayPromises:{'2026-11-10':{startAt:'10:00',outcome:{status:'missed' as const,day,at,minutes:10,won:1000}}}} as any);
test('reads actual rows including zero won, not wallet balance deltas or policy defaults',()=>{
 const r=walletPenaltyDetails(record(),day,{day,penaltyMinutes:50,debtMinutes:60} as any);
 expect(r.recordedMinutes).toBe(50);expect(r.carriedMinutes).toBe(60);expect(r.mismatch).toBe(false);
 expect(r.rows.map(row=>[row.kind,row.minutes,row.won])).toEqual([['공부 중단',10,500],['긴급 해제',30,0],['놓친 약속',10,1000]]);
 expect(r.rows[2].id).toBe('promise:2026-11-10');
});
test('unexplained native minutes stay unexplained',()=>{
 const r=walletPenaltyDetails(emptyData(),day,{day,penaltyMinutes:60,debtMinutes:0} as any);
 expect(r).toMatchObject({nativeMinutes:60,recordedMinutes:0,unexplainedMinutes:60,mismatch:true});expect(r.rows).toEqual([]);
});
test('local rows greater than the device total are a discrepancy, not a new refund or negative penalty',()=>{
 expect(walletPenaltyDetails(record(),day,{day,penaltyMinutes:30} as any)).toMatchObject({recordedMinutes:50,nativeMinutes:30,unexplainedMinutes:0,mismatch:true});
});
test('old-day device totals and absent totals are unknown rather than zero',()=>{
 expect(walletPenaltyDetails(record(),day,{day:'2026-11-10',penaltyMinutes:60,debtMinutes:60} as any)).toMatchObject({nativeMinutes:undefined,carriedMinutes:undefined,recordedMinutes:50,mismatch:false});
 expect(walletPenaltyDetails(record(),day,null).nativeMinutes).toBeUndefined();
});
test('other days, kept promises and broken rows do not become charges',()=>{
 const data=record();data.focusPenalties.push({id:'old',day:'2026-11-10',minutes:10,won:1000},{id:'bad',day,minutes:-10,won:1000});
 data.emergencyUnlocks.push(null,{id:'bad',day,minutes:NaN});data.dayPromises.extra={outcome:{status:'kept',day,minutes:10,won:1000}};
 expect(walletPenaltyDetails(data,day,null).recordedMinutes).toBe(50);
});
test('an unexplained device 60 and carried 60 are displayed separately without fabricating a quit',async()=>{
 (globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;
 const renderer=require('react-test-renderer');let tree:any;
 await renderer.act(async()=>{tree=renderer.create(React.createElement(WalletPenaltyDetails,{data:emptyData(),dayKey:day,native:{day,penaltyMinutes:60,debtMinutes:60} as any}))});
 const text=JSON.stringify(tree.toJSON());expect(text).toContain('기기 합계 중 세부 미확인 60분');expect(text).toContain('어제에서 넘어온 부족분 60분');expect(text).not.toContain('공부 중단');
 await renderer.act(async()=>tree.unmount());
});

// 11/14 대표님: "어쩌다가 벌점 받았는지도, 언제 받은지도 모르겠어" — 시간·이유와 넘어온 분의 계산을 보여 준다.
test('each penalty shows its time and cause',()=>{
 const rows=walletPenaltyDetails(record(),day,null).rows;
 expect(rows.map(r=>r.at)).toEqual(['10:00','10:00','10:00']);
 expect(rows[0].why).toContain('그만뒀어요');expect(rows[2].why).toContain('10:00에 시작하기로 한 약속');
});
test('a carried shortfall is split into penalty, earlier carry, use and earnings from the app record',()=>{
 const data={...emptyData(),playLog:{consumed:{'2026-11-10':95}}} as any;
 const r=walletPenaltyDetails(data,day,{day,penaltyMinutes:0,debtMinutes:60} as any);
 expect(r.carry).toMatchObject({from:'2026-11-10',penalty:0,before:0,used:95,earned:0,raw:95,carried:60,capped:true});
 const lines=carryText(r.carry!,day);
 expect(lines[0]).toBe('어제 벌점 0분 + 쓴 시간 95분 − 모은 시간 0분 = 95분 (최대 60분까지만 넘어와요)');
 expect(lines[1]).toContain('벌점은 없었어요');
 expect(walletPenaltyDetails(emptyData(),day,null).carry).toBeUndefined();
});
test('past days list penalties and carries newest first, skipping quiet days',()=>{
 const data={...record(),playLog:{consumed:{'2026-11-11':20}}} as any;
 const past=pastPenaltyDays(data,'2026-11-13');
 expect(past.map(d=>d.day)).toEqual(['2026-11-12','2026-11-11']);
 expect(past[0].rows).toEqual([]);expect(past[0].carry).toMatchObject({penalty:50,used:20,carried:60});
 expect(past[1]).toMatchObject({minutes:50,won:1500});
});
