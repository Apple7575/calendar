/**
 * Prints the weekly measurement table from an exported backup file. Local only: no network, numbers only.
 * The file must live OUTSIDE this repository (it is the team lead's personal record).
 *
 * PowerShell:
 *   $env:METRICS_FILE='C:\Users\me\private\routine-backup-2026-12-01.json'
 *   $env:METRICS_INSTALL_DAY='2026-11-12'   # optional: the day build 50 was installed
 *   $env:METRICS_FROM='2026-10-01'          # optional: first day to show (default: 8 weeks before install, else 12 weeks ago)
 *   npx.cmd jest --testMatch "**\/scripts/metrics/runReport.ts" --silent=false
 */
jest.mock('@react-native-async-storage/async-storage',()=>require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
import {readFileSync,realpathSync} from 'fs';
import {relative,resolve,isAbsolute} from 'path';
import {addDays} from '../../src/lib/dateUtils';
import {routineDay,type RoutineData} from '../../src/lib/routineModel';
import {compare,formatReport,weekRows} from './weeklyMetrics';

const DAY=/^\d{4}-\d{2}-\d{2}$/;
const REPO=resolve(__dirname,'..','..');

export function readBackup(path:string):RoutineData{
 if(!isAbsolute(path))throw new Error('METRICS_FILE에 전체 경로를 적어 주세요.');
 const real=realpathSync(path),rel=relative(realpathSync(REPO),real);
 if(!rel.startsWith('..')&&!isAbsolute(rel))throw new Error('개인 기록 파일은 저장소 밖에 두어 주세요.');
 const parsed=JSON.parse(readFileSync(real,'utf8'));
 const data=(parsed?.schema==='routine.backup.v1'?parsed.data:parsed) as RoutineData;
 if(!data||data.version!==1||!data.days||typeof data.days!=='object')throw new Error('백업 파일 형식이 아니에요.');
 return data;
}

test('weekly measurement report',()=>{
 const file=process.env.METRICS_FILE,install=process.env.METRICS_INSTALL_DAY,from=process.env.METRICS_FROM;
 if(!file){process.stdout.write('METRICS_FILE이 없어서 건너뜀\n');return;}
 if(install&&!DAY.test(install))throw new Error('METRICS_INSTALL_DAY는 YYYY-MM-DD로 적어 주세요.');
 if(from&&!DAY.test(from))throw new Error('METRICS_FROM은 YYYY-MM-DD로 적어 주세요.');
 const data=readBackup(file),today=routineDay();
 const start=from??(install?addDays(install,-8*7):addDays(today,-12*7));
 const rows=weekRows(data,start);
 process.stdout.write('\n'+formatReport(rows,install?compare(rows,install):undefined)+'\n');
});
