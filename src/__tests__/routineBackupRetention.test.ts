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

// 11/14 대표님 점검 요청: 내용이 같으면 새 백업 없음, 올린 파일이 확인된 뒤에만 정리, 방금 올린 파일은 절대 안 지움.
jest.mock('../lib/safeLoad',()=>({openSavedData:(d:unknown)=>d,validateRoutineData:()=>{}}));
jest.mock('../lib/commitments',()=>({repairSavedData:(d:unknown)=>d}));
import {backupFingerprint,uploadRoutineBackup} from '../lib/routineBackup';

test('fingerprint follows the content only',()=>{
 expect(backupFingerprint('{"a":1}')).toBe(backupFingerprint('{"a":1}'));
 expect(backupFingerprint('{"a":1}')).not.toBe(backupFingerprint('{"a":2}'));
 expect(backupFingerprint('ab')).not.toBe(backupFingerprint('ba'));
});

test('an unchanged auto backup uploads nothing; a changed one uploads once and reports its fingerprint',async()=>{
 mockUpload.mockResolvedValue({error:null});mockList.mockResolvedValue({data:[],error:null});
 let seen='';
 const at=await uploadRoutineBackup({x:1} as any,'u1',{onFingerprint:f=>{seen=f}});
 expect(at).toBeTruthy();expect(mockUpload).toHaveBeenCalledTimes(1);
 expect(await uploadRoutineBackup({x:1} as any,'u1',{skipIfFingerprint:seen})).toBeNull();
 expect(mockUpload).toHaveBeenCalledTimes(1);
 expect(await uploadRoutineBackup({x:2} as any,'u1',{skipIfFingerprint:seen})).toBeTruthy();
 expect(mockUpload).toHaveBeenCalledTimes(2);
});

test('old backups are removed only after the new file is found with the right size',async()=>{
 const old=Array.from({length:8},(_,i)=>({name:name(1000+i),metadata:{size:1}}));
 let uploaded='',bytes=0;
 mockUpload.mockImplementation(async(path:string,body:string)=>{uploaded=path.split('/').pop()!;bytes=new TextEncoder().encode(body).length;return {error:null}});
 mockRemove.mockResolvedValue({error:null});
 // 1) 새 파일이 목록에 없으면 아무것도 지우지 않는다.
 mockList.mockImplementation(async(_f:string,o:{search?:string})=>({data:o.search?[]:old,error:null}));
 await uploadRoutineBackup({x:1} as any,'u1');expect(mockRemove).not.toHaveBeenCalled();
 // 2) 크기가 다르면 지우지 않는다.
 mockList.mockImplementation(async(_f:string,o:{search?:string})=>({data:o.search?[{name:uploaded,metadata:{size:bytes+1}}]:old,error:null}));
 await uploadRoutineBackup({x:1} as any,'u1');expect(mockRemove).not.toHaveBeenCalled();
 // 3) 확인되면 새 파일 + 최근 4개를 남기고 나머지를 지운다.
 mockList.mockImplementation(async(_f:string,o:{search?:string;offset?:number})=>({data:o.search?[{name:uploaded,metadata:{size:bytes}}]:[...old,{name:uploaded,metadata:{size:bytes}}],error:null}));
 await uploadRoutineBackup({x:1} as any,'u1');
 const removed=mockRemove.mock.calls.flatMap(c=>c[0] as string[]);
 expect(removed).not.toContain(`u1/routine-backups/${uploaded}`);expect(removed).toHaveLength(4);
});

test('upload failure throws and never prunes',async()=>{
 mockUpload.mockResolvedValue({error:{message:'network'}});
 await expect(uploadRoutineBackup({x:1} as any,'u1')).rejects.toThrow('network');
 expect(mockList).not.toHaveBeenCalled();expect(mockRemove).not.toHaveBeenCalled();
});

test('the just-uploaded file is protected even if its name sorts oldest',()=>{
 const names=[name(5),name(6),name(7),name(8),name(9),name(10),name(1)];
 expect(backupsToDelete(names,5,name(1))).toEqual([name(5)]);
});
