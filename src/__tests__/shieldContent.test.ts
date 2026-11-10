import {shieldView,shieldFriend,SHIELD_TITLE} from '../lib/shieldContent';
import type {GoalWidgetPayload} from '../lib/goalWidget';

const today='2026-11-12'; // Thursday; week starts Monday 2026-11-09
const payload=(over:Partial<NonNullable<GoalWidgetPayload['goal']>>|null):GoalWidgetPayload=>({v:1,day:today,weekStart:'2026-11-09',goal:over===null?null:{title:'전기기사 합격',why:'합격해서 이직하려고',dueDate:'2026-12-01',week:{count:1,target:5},others:0,...over}});

describe('BL-35 shield words',()=>{
 it('A: goal + gate on → title, D-n, week count, quoted reason, gate button',()=>{
  const v=shieldView({payload:payload({}),gateOn:true,today});
  expect(v).toMatchObject({case:'A',title:SHIELD_TITLE,primary:'관문으로 가기',secondary:'닫기'});
  expect(v.subtitle).toEqual(['전기기사 합격 · D-19','이번 주 1/5일','"합격해서 이직하려고"']);
  expect(v.notification.body).toBe('눌러서 두 손가락 30초 또는 단어 10장');
 });
 it('A: no reason line at all when the reason is empty or hidden (no empty quotes)',()=>{
  expect(shieldView({payload:payload({why:null}),gateOn:true,today}).subtitle).toEqual(['전기기사 합격 · D-19','이번 주 1/5일']);
  expect(shieldView({payload:payload({why:'  '}),gateOn:true,today}).subtitle.some(l=>l.includes('""'))).toBe(false);
 });
 it('cuts a long reason with … at the given length',()=>{
  const v=shieldView({payload:payload({why:'가나다라마바사아자차카타파하'}),gateOn:true,today,whyMax:5});
  expect(v.subtitle[v.subtitle.length-1]).toBe('"가나다라…"');
 });
 it('B: no goal + gate on → plain line',()=>{
  const v=shieldView({payload:payload(null),gateOn:true,today});
  expect(v).toMatchObject({case:'B',subtitle:['오늘 할 공부를 마치면 열 수 있어요'],primary:'관문으로 가기'});
 });
 it('C: gate off → same lines, button opens the app',()=>{
  const v=shieldView({payload:payload({}),gateOn:false,today});
  expect(v).toMatchObject({case:'C',primary:'루틴 친구들 열기'});
  expect(v.notification.body).toBe('눌러서 루틴 친구들 열기');
 });
 it('D: unreadable value, unknown shape or unknown gate → app button',()=>{
  for(const args of [{payload:null,gateOn:true},{payload:{v:2},gateOn:true},{payload:payload({}),gateOn:null}] as const){
   expect(shieldView({...args,today})).toMatchObject({case:'D',primary:'루틴 친구들 열기',subtitle:['루틴 친구들에서 오늘 공부를 확인해요']});
  }
 });
 it('has no "5분만"-style button: only gate / open app / close',()=>{
  const all=[shieldView({payload:payload({}),gateOn:true,today}),shieldView({payload:null,gateOn:null,today})];
  for(const v of all){expect(['관문으로 가기','루틴 친구들 열기']).toContain(v.primary);expect(v.secondary).toBe('닫기');}
 });
 it('friend falls back to C01 for missing or unknown ids',()=>{
  expect(shieldFriend('C03')).toBe('C03');
  expect(shieldFriend(undefined)).toBe('C01');
  expect(shieldFriend('C99')).toBe('C01');
 });
});
