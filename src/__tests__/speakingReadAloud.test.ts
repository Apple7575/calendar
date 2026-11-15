import {emptyData,getDay,routineDay} from '../lib/routineModel';
import {creditSpeakingReadAloud,saveSpeakingAnswer,settleSpeaking,speakingRecords} from '../lib/speaking';
import {speakingCharWeight,speakingTopic} from '../lib/speakingTopics';
import {moneySummary,PROPOSED_MONEY_RATES,reconcileMoneyRewards,startMoneyRewards} from '../lib/moneyRewards';

jest.mock('../lib/supabase',()=>({supabase:{}}));
const at=new Date(2026,10,5,9).getTime(),key=routineDay(new Date(at));
const topic=speakingTopic('executive-interview')!,en=speakingTopic('english-interview')!;
const text=(n:number)=>Array.from({length:n},(_,i)=>String.fromCharCode(0xAC00+(i*i*7+i)%11172)).join('');
const base=(topicId=topic.id)=>saveSpeakingAnswer(emptyData(),{id:'a',topicId,topicTitle:'t',question:'q',answer:text(100),seconds:60},at);
const rec=(d:ReturnType<typeof base>)=>speakingRecords(d)[0];

describe('creditSpeakingReadAloud',()=>{
 test('500 chars read aloud fill step one: 5 minutes',()=>{
  const d=creditSpeakingReadAloud(base(),'a','improved',text(500),at);
  expect(getDay(d,key).speakingRewards).toEqual({chars:0,steps:1});
  expect(getDay(d,key).bonus?.speaking).toBe(5);
  expect(rec(d).readAloud?.improved).toEqual({chars:500,minutes:5,rewardDay:key});
 });
 test('the credit never exceeds the characters of the source text',()=>{
  const d=creditSpeakingReadAloud(base(),'a','improved',text(900),at,300);
  expect(rec(d).readAloud?.improved?.chars).toBe(300);
 });
 test('empty text changes nothing and keeps the credit',()=>{
  const d=base();expect(creditSpeakingReadAloud(d,'a','improved','  ',at)).toBe(d);
 });
 test('a second call for the same kind changes nothing',()=>{
  const d=creditSpeakingReadAloud(base(),'a','improved',text(500),at);
  expect(creditSpeakingReadAloud(d,'a','improved',text(500),at)).toBe(d);
 });
 test('improved and model each count',()=>{
  const d=creditSpeakingReadAloud(creditSpeakingReadAloud(base(),'a','improved',text(300),at),'a','model',text(300),at);
  expect(getDay(d,key).speakingRewards).toEqual({chars:100,steps:1});
  expect(getDay(d,key).bonus?.speaking).toBe(5);
 });
 test('an unknown id leaves data alone',()=>{
  const d=base();expect(creditSpeakingReadAloud(d,'zzz','model',text(500),at)).toBe(d);
 });
 test('works on a settled session',()=>{
  const d=creditSpeakingReadAloud(settleSpeaking(base(),'a',undefined,at),'a','model',text(500),at);
  expect(getDay(d,key).bonus?.speaking).toBe(5);
  expect(rec(d).status).toBe('settled');
 });
 test('topic char weight applies (English counts half)',()=>{
  const d=creditSpeakingReadAloud(base(en.id),'a','improved',text(500),at);
  expect(rec(d).readAloud?.improved?.chars).toBe(Math.floor(500*speakingCharWeight(en.id)));
 });
});

describe('read-aloud money',()=>{
 test('pays once per kind through the ledger',()=>{
  const wallet=startMoneyRewards(base(),key,'wallet',PROPOSED_MONEY_RATES,new Date(at));
  const one=reconcileMoneyRewards(wallet,creditSpeakingReadAloud(wallet,'a','improved',text(500),at),key,new Date(at));
  expect(moneySummary(one).available).toBe(500);
  expect(one.money!.entries.some(e=>e.id==='speaking-read:a:improved')).toBe(true);
  const again=reconcileMoneyRewards(one,creditSpeakingReadAloud(one,'a','improved',text(500),at),key,new Date(at));
  expect(moneySummary(again).available).toBe(500);
  const two=reconcileMoneyRewards(one,creditSpeakingReadAloud(one,'a','model',text(1000),at),key,new Date(at));
  expect(moneySummary(two).available).toBe(1000);
 });
});
