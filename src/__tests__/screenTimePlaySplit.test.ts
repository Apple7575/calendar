// BL-43 (Felix): a stretch that started as an emergency unlock and carried on as reward use was filed as emergency all
// the way, so that reward use was left out of the balance (decision #39 A). Swift cannot compile on Windows, so this
// mirrors the recordPlay branch in ScreenTimeState.swift and checks the Swift source keeps it.
import fs from 'fs';
import path from 'path';

const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8');
const swift=read('modules/routine-screen-time/ios/ScreenTimeState.swift');

type Row={s:number;e?:number;emergency?:true};
// The part of recordPlay this card touches: the last stretch is open and the apps are still open.
function stillOpen(log:Row[],time:number,emergency:boolean,until?:number){
 const last=log[log.length-1];
 if(!last||last.e!==undefined)return log;
 if((last.emergency===true)===emergency)return log;
 let cut=time;
 if(last.emergency===true&&until!==undefined)cut=Math.min(cut,Math.max(last.s,until));
 const out=log.slice(0,-1);
 if(cut>last.s)out.push({...last,e:cut});
 const start=last.emergency===true&&!emergency&&time-cut>120?time:cut;
 out.push({s:start,...(emergency?{emergency:true as const}:{})});
 return out;
}
const openReward=(log:Row[],end:number)=>log.reduce((n,r)=>r.emergency?n:n+Math.max(0,(r.e??end)-r.s),0);

test('an emergency unlock that ran out while reward use was on, noticed within 2 minutes: cut where it ended, the rest is reward use',()=>{
 const log=stillOpen([{s:1000,emergency:true}],2900,false,2800);
 expect(log).toEqual([{s:1000,e:2800,emergency:true},{s:2800}]);
 expect(openReward(log,2900)).toBe(100);
});
test('noticed more than 2 minutes late (the end write was missed): the reward stretch starts now, the gap is not charged',()=>{
 const log=stillOpen([{s:1000,emergency:true}],5000,false,2800);
 expect(log).toEqual([{s:1000,e:2800,emergency:true},{s:5000}]);
 expect(openReward(log,5000)).toBe(0);
});
test('reward use that turned into an emergency unlock: cut now, the unlock is its own stretch',()=>{
 expect(stillOpen([{s:1000}],3000,true)).toEqual([{s:1000,e:3000},{s:3000,emergency:true}]);
});
test('the same reason: nothing changes; an end before the start drops the empty stretch',()=>{
 expect(stillOpen([{s:1000,emergency:true}],3000,true,4000)).toEqual([{s:1000,emergency:true}]);
 expect(stillOpen([{s:1000}],3000,false)).toEqual([{s:1000}]);
 // An unlock end before the stretch start leaves no emergency stretch; noticed late, reward use starts now.
 expect(stillOpen([{s:1000,emergency:true}],3000,false,500)).toEqual([{s:3000}]);
 expect(stillOpen([{s:1000,emergency:true}],1060,false,500)).toEqual([{s:1000}]);
});

test('the Swift source has the same branch, after the closing branch and before a new stretch',()=>{
 const play=swift.slice(swift.indexOf('static func recordPlay'),swift.indexOf('private static func playCutoff'));
 expect(play).toContain('} else if (last.emergency == true) != emergency {');
 expect(play).toContain('if last.emergency == true, let until = state.emergencyUntil { cut = min(cut, max(last.s, until)) }');
 expect(play).toContain('if cut > last.s { log[log.count - 1].e = cut } else { log.removeLast() }');
 expect(play).toContain('let start: Double = (last.emergency == true && !emergency && time - cut > 120) ? time : cut');
 expect(play).toContain('log.append(PlayInterval(s: start, emergency: emergency ? true : nil))');
 expect(play.indexOf('if !open {')).toBeLessThan(play.indexOf('else if (last.emergency == true) != emergency'));
 expect(read('targets/screentime/ScreenTimeState.swift')).toBe(swift);
});
