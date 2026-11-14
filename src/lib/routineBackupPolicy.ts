// 루틴 백업 보관 규칙(서버 없이 계산만). routineBackup.ts와 RoutineProvider가 같이 쓴다.
/**
 * 11/14 Supabase 용량 초과 사고: 기록이 바뀔 때마다 5초 뒤 전체 백업(약 7MB)을 새 파일로 올리고 지우지 않아
 * 한 달에 2,304개·15.8GB가 쌓였다. 이제 자동 백업은 6시간에 한 번, 올린 뒤에는 최근 5개만 남긴다.
 */
export const BACKUP_KEEP=5;
export const AUTO_BACKUP_EVERY_MS=6*60*60*1000;
const BACKUP_NAME=/^(\d+)-[a-z0-9]+\.json$/;
/** 지울 백업 이름: 파일 이름 앞 숫자(올린 시각 ms)로 새것부터 세어 keep개 뒤의 것. 모양이 다른 파일은 건드리지 않는다. */
export function backupsToDelete(names:readonly string[],keep=BACKUP_KEEP):string[]{
 return names.filter(n=>BACKUP_NAME.test(n)).sort((a,b)=>Number(BACKUP_NAME.exec(b)![1])-Number(BACKUP_NAME.exec(a)![1])).slice(Math.max(1,keep));
}
/** 자동 백업을 올릴 때인지: 마지막 자동 백업 뒤 6시간이 지났을 때만. */
export const autoBackupDue=(lastAt:number|null,now=Date.now())=>lastAt===null||!Number.isFinite(lastAt)||now-lastAt>=AUTO_BACKUP_EVERY_MS;
