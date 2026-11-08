// BL-45 (Sophie review): the next-study notification shows on the Lock Screen, so with the switch on its body says
// "집중 공부" too, and it is not scheduled before the switch is read. NextStudyGate has many parts, so this checks
// the wiring in its source and the alarm text itself.
import fs from 'fs';
import path from 'path';
const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8').replace(/\r\n/g,'\n');

test('the gate passes HIDDEN_SUBJECT when the switch is on and waits until it is read',()=>{
 const src=read('src/features/routine/NextStudyGate.tsx');
 expect(src).toContain("const [hideSubject,,hideLoaded]=useHideLockSubject();");
 expect(src).toContain('if(ready&&hideLoaded)void syncNextStudyAlarm(at,hideSubject?HIDDEN_SUBJECT:subject,face)');
 expect(src).toContain('[ready,hideLoaded,hideSubject,at,subject,face]');
});
test('the alarm body is built only from what it is given (no other subject source)',()=>{
 const src=read('src/lib/studyReservationAlarm.ts');
 expect(src).toContain('body:`${notificationSubject(subject)} 2분부터 시작해요.`');
 expect(src.match(/subject/g)!.length).toBeLessThanOrEqual(6);
});
test('the switch wording names both places',()=>{
 expect(read('src/features/routine/SettingsHubScreen.tsx')).toContain('잠금 화면·알림에 과목 숨기기');
});
