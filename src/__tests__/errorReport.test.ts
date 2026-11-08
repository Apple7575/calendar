// BL-25 ④: 오류는 기기에만 모으고(최대 20줄, 하루 한 번), 보내기는 꺼져 있다. 원문·호출 경로는 남기지 않는다.
const mockStore=new Map<string,string>();
jest.mock('@react-native-async-storage/async-storage',()=>({__esModule:true,default:{getItem:async(k:string)=>mockStore.get(k)??null,setItem:async(k:string,v:string)=>{mockStore.set(k,v);},removeItem:async(k:string)=>{mockStore.delete(k);}}}));
jest.mock('expo-constants',()=>({__esModule:true,default:{platform:{ios:{buildNumber:'55'}}}}));
const mockAppState:{fn?:(s:string)=>void}={};
jest.mock('react-native',()=>({AppState:{addEventListener:(_:string,fn:(s:string)=>void)=>{mockAppState.fn=fn;return {remove:()=>{}};}}}));
import fs from 'fs';
import path from 'path';
import {addLine,checkUncleanExit,errorLine,errorMessage,flushErrors,installErrorReport,MAX_LINES,queueError,queuedErrors,resetErrorReportForTest,SEND_ENABLED,ERROR_QUEUE_KEY,SESSION_KEY} from '../lib/errorReport';
import {addFeatureErrorListener,noteFeatureError,recentFeatureErrors,resetFeatureErrorsForTest} from '../lib/featureErrors';
import {setSwitchesForTest} from '../lib/featureSwitches';

beforeEach(()=>{mockStore.clear();resetErrorReportForTest();resetFeatureErrorsForTest();setSwitchesForTest(null);});

test('sending is off in this build, and flush sends nothing while off',async()=>{
 expect(SEND_ENABLED).toBe(false);
 await queueError('tab.today','render',new Error('x'));
 const send=jest.fn(async()=>true);
 expect(await flushErrors(send)).toBe(0);expect(send).not.toHaveBeenCalled();
 expect(await queuedErrors()).toHaveLength(1);
});

test('a line keeps only name and the first 200 characters, no stack, plus build and switches that are off',()=>{
 setSwitchesForTest({device:{promise:false}});
 const e=new TypeError('a\n  b   '+'가'.repeat(400));
 const line=errorLine('card.month_album','render',e,Date.UTC(2026,10,8,3));
 expect(line.message.length).toBe(200);expect(line.message.startsWith('TypeError: a b ')).toBe(true);expect(line.message).not.toContain('\n');
 expect(JSON.stringify(line)).not.toContain('at ');
 expect(line).toMatchObject({build:55,area:'card.month_album',kind:'render',flags:['promise'],at:'2026-11-08T03:00:00.000Z'});
 expect(errorLine('<script>','render',e).area).toBe('unknown');
 expect(errorMessage('글')).toBe('string: 글');expect(errorMessage(undefined)).toBe('undefined');
 expect(errorMessage(new SyntaxError('Unexpected token "일기 내용" at 1,234 on 2026-11-08 · 12,000원'))).toBe('SyntaxError: Unexpected token "…" at # on #-#-# · #원');
 expect(errorMessage(new Error("key '비밀' missing"))).toBe("Error: key '…' missing");
});

test('the same error once a day, at most 20 lines, oldest dropped',()=>{
 const l=(i:number,day=8)=>errorLine('a'+i,'render',new Error('m'),Date.UTC(2026,10,day,3));
 let lines=addLine([],l(1));expect(addLine(lines,l(1))).toBe(lines);
 lines=addLine(lines,l(1,9));expect(lines).toHaveLength(2);
 for(let i=2;i<40;i++)lines=addLine(lines,l(i));
 expect(lines).toHaveLength(MAX_LINES);expect(lines[MAX_LINES-1].area).toBe('a39');
});

test('broken saved queue reads as empty and is replaced',async()=>{
 mockStore.set(ERROR_QUEUE_KEY,'{bad');
 await queueError('x','render',new Error('m'));
 expect(await queuedErrors()).toHaveLength(1);
});

test('when sending is on later, only sent lines are removed; a failed send keeps them',async()=>{
 await queueError('a','render',new Error('m'));await queueError('b','handler',new Error('m'));
 expect(await flushErrors(async()=>false,true)).toBe(0);expect(await queuedErrors()).toHaveLength(2);
 expect(await flushErrors(async()=>{throw new Error('net')},true)).toBe(0);
 expect(await flushErrors(async()=>true,true)).toBe(2);expect(await queuedErrors()).toEqual([]);
});

test('unclean exit: a marker left from last time is reported once; going to the background clears it',async()=>{
 expect(await checkUncleanExit()).toBe(false);
 expect(await checkUncleanExit()).toBe(true);
 mockStore.delete(SESSION_KEY);
 const seen:string[]=[];addFeatureErrorListener((area,_e,kind)=>seen.push(area+':'+kind));
 mockStore.set(SESSION_KEY,'1');
 installErrorReport();
 await new Promise(r=>setTimeout(r,0));await new Promise(r=>setTimeout(r,0));
 expect(seen).toEqual(['app:unclean_exit']);
 mockAppState.fn!('background');await new Promise(r=>setTimeout(r,0));
 expect(mockStore.has(SESSION_KEY)).toBe(false);
 mockAppState.fn!('active');await new Promise(r=>setTimeout(r,0));
 expect(mockStore.has(SESSION_KEY)).toBe(true);
});

test('after install, boundary errors and global errors land in the queue; the old global handler still runs',async()=>{
 const previous=jest.fn();let handler:(e:unknown,f?:boolean)=>void=()=>{};
 (globalThis as any).ErrorUtils={getGlobalHandler:()=>previous,setGlobalHandler:(fn:any)=>{handler=fn;}};
 try{
  installErrorReport();
  noteFeatureError('tab.goal',new Error('그리기'));
  handler(new Error('버튼'),true);
  await new Promise(r=>setTimeout(r,10));
  const lines=await queuedErrors();
  expect(lines.map(l=>l.area+':'+l.kind)).toEqual(expect.arrayContaining(['tab.goal:render','global:handler']));
  expect(previous).toHaveBeenCalledTimes(1);
 }finally{delete (globalThis as any).ErrorUtils;}
});

test('recent errors keep the last 3 without messages, and every listener hears each one',()=>{
 const a:string[]=[],b:string[]=[];addFeatureErrorListener(x=>a.push(x));const off=addFeatureErrorListener(x=>b.push(x));
 addFeatureErrorListener(()=>{throw new Error('listener broke')});
 for(const n of ['1','2','3','4'])noteFeatureError('a'+n,new Error('secret text'),'render',Number(n));
 off();noteFeatureError('a5',new Error('m'),'handler',5);
 expect(recentFeatureErrors()).toEqual([{area:'a5',kind:'handler',at:5},{area:'a4',kind:'render',at:4},{area:'a3',kind:'render',at:3}]);
 expect(JSON.stringify(recentFeatureErrors())).not.toContain('secret');
 expect(a).toEqual(['a1','a2','a3','a4','a5']);expect(b).toEqual(['a1','a2','a3','a4']);
});

test('the error table migration: insert own rows only, no read policy, message 200 and a daily cap',()=>{
 const sql=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261108000400_error_events.sql'),'utf8');
 expect(sql).toMatch(/enable row level security/);expect(sql).toMatch(/for insert to authenticated with check \(\s*user_id = auth\.uid\(\)/);
 expect(sql).not.toMatch(/on public\.error_events\s+for (select|update|delete)/);expect(sql).not.toMatch(/for update|for delete/);
 expect(sql).toMatch(/on public\.error_reporters\s+for select to authenticated using \(user_id = auth\.uid\(\)\)/);
 expect(sql).toMatch(/char_length\(message\) <= 200/);expect(sql).toMatch(/>= 100/);
 expect(sql).toMatch(/error_flag_names_ok\(flags\)/);expect(sql).toMatch(/array_to_string\(flags, ','\)\) <= 600/);
 expect(sql).toMatch(/exists \(select 1 from public\.error_reporters/);expect(sql).toMatch(/pg_advisory_xact_lock/);
 expect(sql).toMatch(/revoke select, update, delete, truncate on public\.error_events from anon, authenticated/);
 expect(sql).not.toMatch(/search_path = public as/);
 const flags=fs.readFileSync(path.join(__dirname,'../../supabase/migrations/20261108000300_feature_flags.sql'),'utf8');
 expect(flags).toMatch(/for select to authenticated using \(true\)/);expect(flags).not.toMatch(/for insert|for update|for delete/);
 expect(flags).toMatch(/revoke insert, update, delete, truncate on public\.feature_flags from anon, authenticated/);
});
