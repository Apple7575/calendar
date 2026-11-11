// BL-96: 앱 쪽 아침 회상 호출. 하루 1회(서버와 같은 KST 날짜), 실패하면 로컬 질문. 네트워크·유료 호출 없음.
import {kstDay} from '../../supabase/functions/_shared/aiUsage';
import {localRecallQuestions} from '../lib/morningRecall';
import {loadMorningRecall} from '../lib/morningRecallApi';

// 서버 경로 회귀 검사는 명시적으로 켠 환경에서만 실행한다. 제품 기본 꺼짐은 별도 검사한다.
jest.mock('../lib/morningRecall',()=>({...jest.requireActual('../lib/morningRecall'),MORNING_RECALL_AI_DEFAULT:true}));

const mockStore=new Map<string,string>();
const mockOrder:string[]=[];
const mockInvoke=jest.fn();
const mockGetUser=jest.fn();
let mockReadFails=false;
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{
 getItem:async(k:string)=>{if(mockReadFails)throw new Error('read');return mockStore.get(k)??null;},
 setItem:async(k:string,v:string)=>{mockOrder.push('save');mockStore.set(k,v);},
}}));
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:(...a:unknown[])=>mockGetUser(...a)},functions:{invoke:(...a:unknown[])=>mockInvoke(...a)}}}));

const L=['적분은 넓이를 구하는 계산','부분적분은 순서가 중요하다','치환하면 범위도 바뀐다','로그의 미분은 역수이다'];
const input={day:'2026-11-09',subject:'수학',lines:L};
const good={questions:[{q:'적분은 무엇을 구하나?',answer:'넓이',lineIndex:0},{q:'부분적분에서 중요한 것은?',answer:'순서',lineIndex:1},{q:'치환하면 무엇도 바뀌나?',answer:'범위',lineIndex:2}]};
const local={source:'local',questions:localRecallQuestions(L)};
const AT=Date.parse('2026-11-10T08:00:00+09:00');

beforeEach(()=>{
 mockStore.clear();mockOrder.length=0;mockReadFails=false;mockInvoke.mockReset();mockGetUser.mockReset();
 mockGetUser.mockResolvedValue({data:{user:{id:'owner'}},error:null});
 mockInvoke.mockImplementation(async()=>{mockOrder.push('invoke');return {data:good,error:null};});
});

test('asks the server once with the recall mode and uses its questions',async()=>{
 expect(await loadMorningRecall(input,AT)).toEqual({source:'ai',questions:good.questions});
 expect(mockInvoke).toHaveBeenCalledTimes(1);
 expect(mockInvoke.mock.calls[0][0]).toBe('handwriting-study');
 expect(mockInvoke.mock.calls[0][1].body).toEqual({mode:'recall',subject:'수학',lines:L});
});

describe('one call a day, on the same day the server counts',()=>{
 test('a second open the same day reuses the questions without a call',async()=>{
  await loadMorningRecall(input,AT);
  expect(await loadMorningRecall(input,AT+3600e3)).toEqual({source:'ai',questions:good.questions});
  expect(mockInvoke).toHaveBeenCalledTimes(1);
 });
 test('the day turns at KST midnight, as on the server, not at the 4am routine day',async()=>{
  const before=Date.parse('2026-11-10T23:59:00+09:00'),after=Date.parse('2026-11-11T00:01:00+09:00');
  expect(kstDay(before)).not.toBe(kstDay(after));
  await loadMorningRecall(input,before);
  await loadMorningRecall(input,after);
  expect(mockInvoke).toHaveBeenCalledTimes(2);
 });
 test('the attempt is saved before the call, so a crash cannot pay twice',async()=>{
  await loadMorningRecall(input,AT);
  expect(mockOrder[0]).toBe('save');
  expect(mockOrder[1]).toBe('invoke');
 });
 test('two opens at the same moment make one call',async()=>{
  const [a,b]=await Promise.all([loadMorningRecall(input,AT),loadMorningRecall(input,AT)]);
  expect(a).toEqual(b);
  expect(mockInvoke).toHaveBeenCalledTimes(1);
 });
 test('another account on the device has its own day',async()=>{
  await loadMorningRecall(input,AT);
  mockGetUser.mockResolvedValue({data:{user:{id:'other'}},error:null});
  await loadMorningRecall(input,AT);
  expect(mockInvoke).toHaveBeenCalledTimes(2);
 });
});

describe('every failure gives the local questions',()=>{
 test.each([
  ['server error',async()=>({data:null,error:{context:{status:500}}})],
  ['daily limit reached on the server',async()=>({data:null,error:{context:{status:429}}})],
  ['a bad answer',async()=>({data:{questions:[{q:'무엇?',answer:'없는말',lineIndex:0}]},error:null})],
  ['no connection',async()=>{throw new Error('offline');}],
 ])('%s, and no retry that day',async(_n,impl)=>{
  mockInvoke.mockImplementation(impl);
  expect(await loadMorningRecall(input,AT)).toEqual(local);
  expect(await loadMorningRecall(input,AT+60e3)).toEqual(local);
  expect(mockInvoke).toHaveBeenCalledTimes(1);
 });
 test('a slow server does not hold the morning screen',async()=>{
  jest.useFakeTimers();
  try{
   mockInvoke.mockImplementation(()=>new Promise(()=>{}));
   const p=loadMorningRecall(input,AT);
   await jest.advanceTimersByTimeAsync(31000);
   expect(await p).toEqual(local);
  }finally{jest.useRealTimers();}
 });
 test('signed out: local, and no call',async()=>{
  mockGetUser.mockResolvedValue({data:{user:null},error:new Error('no')});
  expect(await loadMorningRecall(input,AT)).toEqual(local);
  expect(mockInvoke).not.toHaveBeenCalled();
 });
 test('the day guard cannot be read: local, and no call',async()=>{
  mockReadFails=true;
  expect(await loadMorningRecall(input,AT)).toEqual(local);
  expect(mockInvoke).not.toHaveBeenCalled();
 });
 test('fewer than three lines: local, and no call',async()=>{
  const short={...input,lines:L.slice(0,2)};
  expect(await loadMorningRecall(short,AT)).toEqual({source:'local',questions:localRecallQuestions(short.lines)});
  expect(mockInvoke).not.toHaveBeenCalled();
 });
 test('saved questions that no longer match the notes are not shown, and no second call',async()=>{
  await loadMorningRecall(input,AT);
  const changed={...input,lines:['전혀 다른 내용의 첫 줄','두 번째 다른 줄입니다','세 번째 다른 줄입니다']};
  expect(await loadMorningRecall(changed,AT+60e3)).toEqual({source:'local',questions:localRecallQuestions(changed.lines)});
  expect(mockInvoke).toHaveBeenCalledTimes(1);
 });
});
