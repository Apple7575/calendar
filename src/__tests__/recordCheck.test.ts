// 아이디어 #10(BL-71): 기록 안전 검사의 숫자와 판정. 가짜 기록만 쓴다.
jest.mock('../lib/supabase',()=>({supabase:{}}));
import {checkRecord,kindOf,recordOf,type CheckRow} from '../../scripts/record-check/core';
import {fakeRecords,NOW} from '../../scripts/record-check/make.test';
const {judge,table}=require('../../scripts/record-check/report.cjs') as {judge:(r:CheckRow,b?:CheckRow|null)=>{stop:string[];note:string[]};table:(l:string,r:CheckRow[],b?:CheckRow[]|null)=>{text:string;stops:number}};

const now=new Date(NOW);
let rows:CheckRow[];
beforeAll(()=>{rows=Object.entries(fakeRecords()).map(([n,r])=>checkRecord(n,r,now));});
const row=(name:string)=>rows.find(r=>r.name===name)!;

test('normal records open as they are, nothing set aside, same numbers, same after reopening and a backup',()=>{
 for(const name of ['정상 기록','큰 정상 기록'])expect(row(name)).toMatchObject({opens:true,sameObject:true,setAsideNew:0,reopenSame:true,backupSame:true});
 expect(row('정상 기록').minutes).toBe(row('정상 기록').rawMinutes);expect(row('정상 기록').balance).toBe(row('정상 기록').rawBalance);
});
test('each broken record still opens, sets lines aside and never ends above what was saved',()=>{
 for(const r of rows.filter(r=>!r.name.includes('정상'))){
  expect(r.opens).toBe(true);expect(r.setAsideNew).toBeGreaterThan(0);expect(r.reopenSame).toBe(true);expect(r.backupSame).toBe(true);
  expect(r.minutes!).toBeLessThanOrEqual(r.rawMinutes!);expect(r.balance!).toBeLessThanOrEqual(r.rawBalance!);
  expect(judge(r).stop).toEqual([]);
 }
 expect(row('타이머 깨짐').setAsideKinds).toEqual({bookTimer:1});
 expect(row('하루 원장 +5분').setAsideKinds).toEqual({'days.<day>.bonus.handwriting':1});
});
test('a record that cannot open, a backup file and line names',()=>{
 const bad=checkRecord('x',{version:9},now);
 expect(bad).toMatchObject({opens:false,minutes:null});expect(bad.error!.length).toBeLessThanOrEqual(80);
 expect(judge(bad).stop).toEqual(['못 엶']);
 const data=fakeRecords()['정상 기록'];
 expect(recordOf({schema:'routine.backup.v1',userId:'u',data})).toBe(data);expect(recordOf(data)).toBe(data);
 expect(kindOf('days.2026-11-05.bonus.handwriting')).toBe('days.<day>.bonus.handwriting');expect(kindOf('money.entries[12]')).toBe('money.entries[]');
});
test('judging against a base commit: more set aside, more minutes or money, a changed reopen stop; other changes are notes',()=>{
 const base=row('정상 기록');
 expect(judge({...base,setAsideNew:2},base).stop).toEqual(['더 빠짐 0→2']);
 expect(judge({...base,minutes:base.rawMinutes!+5},base).stop).toEqual([`분 늘어남 ${base.rawMinutes}→${base.rawMinutes!+5}`]);
 expect(judge({...base,balance:base.rawBalance!+1},base).stop).toEqual([`잔액 늘어남 ${base.rawBalance}→${base.rawBalance!+1}`]);
 expect(judge({...base,reopenSame:false,backupSame:false},base).stop).toEqual(['다시 열면 달라짐','백업 왕복 다름']);
 expect(judge({...base,opens:false},base).stop).toEqual(['못 엶']);
 expect(judge({...base,minutes:base.minutes!-5,setAsideNew:0},{...base,setAsideNew:3})).toEqual({stop:[],note:[`분 ${base.minutes}→${base.minutes!-5}`,'덜 빠짐 3→0']});
 // 덜 빠졌어도 되살아난 줄이 백업 검사(validate)에서 깨지면 ⚠가 아니라 ✋
 const lessButBroken={...base,setAsideNew:0,backupSame:false},less=table('x',[lessButBroken],[{...base,setAsideNew:3}]);
 expect(judge(lessButBroken,{...base,setAsideNew:3}).stop).toEqual(['백업 왕복 다름']);
 expect(less.stops).toBe(1);expect(less.text).toContain('✋ 백업 왕복 다름');expect(less.text).not.toContain('⚠');
});
test('the table has one line per record, a count of stops and no record text',()=>{
 const t=table('지금 폴더',rows,null);
 expect(t.stops).toBe(0);expect(t.text.split('\n').filter(l=>l.startsWith('| ')&&!l.startsWith('| 기록')).length).toBe(rows.length);
 expect(t.text).toContain('멈춤 0개 / 기록 7개');
 const words=fakeRecords()['정상 기록'].words.map(w=>w.front);
 for(const w of words)expect(t.text).not.toContain(`| ${w}`);
 expect(table('x',[{...rows[0],setAsideNew:1}],[rows[0]]).stops).toBe(1);
});
