// 내려받은 루틴 백업이 앱의 복원 경로(openBackup)를 그대로 통과하는지 확인한다.
// 평소에는 건너뛴다. 정리 도구(scripts/routine-backup-cleanup.mjs)가 받은 파일이 있을 때만:
//   BACKUP_CHECK_DIR=<out>/keep/<user-id>  jest src/__tests__/backupFileCheck.test.ts
import fs from 'node:fs';
import path from 'node:path';
jest.mock('../lib/supabase',()=>({supabase:{}}));
import {openBackup} from '../lib/routineBackup';

const dir=process.env.BACKUP_CHECK_DIR;
const run=dir&&fs.existsSync(dir)?test:test.skip;
run('every kept backup opens through the app restore path',()=>{
 const uid=path.basename(dir!);
 const files=fs.readdirSync(dir!).filter(f=>/^\d+-[a-z0-9]+\.json$/.test(f)).sort().reverse();
 expect(files.length).toBeGreaterThan(0);
 for(const f of files){
  const b=openBackup(JSON.parse(fs.readFileSync(path.join(dir!,f),'utf8')),uid,new Date());
  expect(b.userId).toBe(uid);expect(Array.isArray(b.data.words)).toBe(true);
  // eslint-disable-next-line no-console
  console.log(`${f}: OK createdAt ${b.createdAt}, words ${b.data.words.length}, days ${Object.keys(b.data.days??{}).length}`);
 }
});
