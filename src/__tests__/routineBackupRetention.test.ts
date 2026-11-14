// 11/14 Supabase 용량 초과 사고(루틴 백업 2,304개 · 15.8GB): 자동 백업은 6시간에 한 번, 최근 5개만 남긴다.
const mockList=jest.fn(),mockRemove=jest.fn(),mockUpload=jest.fn();
jest.mock('../lib/supabase',()=>({supabase:{auth:{getUser:async()=>({data:{user:{id:'u1'}},error:null})},storage:{from:()=>({list:(...a:unknown[])=>mockList(...a),remove:(...a:unknown[])=>mockRemove(...a),upload:(...a:unknown[])=>mockUpload(...a)})}}}));
import {AUTO_BACKUP_EVERY_MS,autoBackupDue,backupsToDelete,pruneRoutineBackups} from '../lib/routineBackup';

const name=(t:number)=>`${t}-abc${t%7}.json`;
beforeEach(()=>{mockList.mockReset();mockRemove.mockReset();mockUpload.mockReset()});

test('keeps the newest five by upload time (numeric, not string order) and never touches other files',()=>{
 const names=[name(9),name(10),name(100),name(11),name(8),name(1000),'notes.txt',name(12)];
 expect(backupsToDelete(names,5).sort()).toEqual([name(8),name(9)].sort());
 expect(backupsToDelete([name(1)],0)).toEqual([]); // always keeps at least one
});

test('auto backup at most every 6 hours',()=>{
 const now=Date.UTC(2026,10,14);
 expect(autoBackupDue(null,now)).toBe(true);
 expect(autoBackupDue(now-AUTO_BACKUP_EVERY_MS+1000,now)).toBe(false);
 expect(autoBackupDue(now-AUTO_BACKUP_EVERY_MS,now)).toBe(true);
});

test('prune pages through every backup and removes the old ones in chunks',async()=>{
 const all=Array.from({length:230},(_,i)=>({name:name(1000+i)}));
 mockList.mockImplementation(async(_f:string,{offset}:{offset:number})=>({data:all.slice(offset,offset+100),error:null}));
 mockRemove.mockResolvedValue({error:null});
 expect(await pruneRoutineBackups('u1')).toBe(225);
 const removed=mockRemove.mock.calls.flatMap(c=>c[0] as string[]);
 expect(removed).toHaveLength(225);expect(removed.every(p=>p.startsWith('u1/routine-backups/'))).toBe(true);
 expect(removed).not.toContain(`u1/routine-backups/${name(1229)}`);
 expect(mockRemove.mock.calls.every(c=>(c[0] as string[]).length<=100)).toBe(true);
});
