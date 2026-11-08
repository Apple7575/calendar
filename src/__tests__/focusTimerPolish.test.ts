// S2-11 (Diana's notes, by felix): three finishing touches on the big focus timer.
import fs from 'fs';
import path from 'path';
const read=(f:string)=>fs.readFileSync(path.join(__dirname,'..','features/routine',f),'utf8').replace(/\r\n/g,'\n');

test("'알람 끄기' stays clear of the ring: at most 200, 72 narrower than the ring, never under 120",()=>{
 // The screen module pulls in native parts, so the formula is checked as written and mirrored here.
 expect(read('PomodoroClock.tsx')).toContain('export const alarmStopWidth=(size:number)=>Math.max(120,Math.min(200,size-72));');
 const alarmStopWidth=(size:number)=>Math.max(120,Math.min(200,size-72));
 expect(alarmStopWidth(290)).toBe(200);
 expect(alarmStopWidth(240)).toBe(168);
 expect(alarmStopWidth(132)).toBe(120);
 const src=read('PomodoroClock.tsx');
 expect(src).toContain('{alarmRinging&&onStopAlarm?<View style={{paddingTop:space.xs,width:alarmStopWidth(size)}}>');
 expect(src).not.toContain("alignSelf:'stretch',paddingHorizontal:24}}><Pressable testID=\"rest-alarm-stop\"");
});
test('the sound and bell marks under the menu button have a small round backing',()=>{
 expect(read('FocusMenu.tsx')).toMatch(/testID="focus-menu-badge"[^>]*borderRadius:9,backgroundColor:p\.panel/);
});
test('landscape sides: the larger of the safe area and 12 pt; portrait keeps the safe area',()=>{
 const src=read('FocusTimerScreen.tsx');
 expect(src).toContain('export const LANDSCAPE_EDGE=12;');
 expect(src).toContain('paddingLeft:wide?Math.max(insets.left,LANDSCAPE_EDGE):insets.left,paddingRight:wide?Math.max(insets.right,LANDSCAPE_EDGE):insets.right');
});
