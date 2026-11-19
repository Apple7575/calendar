import {parseRadioProgress,resumeIndex,continueList,newEpisodes,pillLabel,timeLabels,segmentBounds,nextInQueue,nextAfterFinish,queueAfter,playerClock,clipFraction,nextRepeat,scrollHideReducer,episodeProgress,SCROLL_HIDE_PX,type RadioProgress} from '../features/routine/radio/radioPodcastModel';
import {coverTint,radioCoverKey} from '../features/routine/RadioCovers';
import type {LongProgram} from '../lib/longRadio';

const ep=(id:string,n=10,extra:Partial<LongProgram>={}):LongProgram=>({id,title:id,sentences:Array.from({length:n},(_,i)=>({id:i,ja:'あ'})),durationSeconds:n*18,...extra});
// n2-01..03 (n2 group), 'a','b' (original group)
const all=[ep('n2-01'),ep('n2-02'),ep('n2-03'),ep('a'),ep('b')];

describe('episodeProgress',()=>{
 test('no record = new; partial = listening with seconds by proportion; full = done',()=>{
  expect(episodeProgress(all[0],{})).toMatchObject({state:'new',fraction:0,totalSec:180,remainingSec:180});
  expect(episodeProgress(all[0],{'n2-01':{pos:4,furthest:5,at:1}})).toMatchObject({state:'listening',fraction:.5,remainingSec:90});
  expect(episodeProgress(all[0],{'n2-01':{pos:9,furthest:10,at:1}})).toMatchObject({state:'done',remainingSec:0});
 });
 test('without durationSeconds uses an approximate per-sentence length',()=>{
  expect(episodeProgress(ep('x',10,{durationSeconds:undefined}),{}).totalSec).toBeGreaterThan(0);
 });
});
describe('continueList',()=>{
 test('no records: first episode of each group',()=>{
  expect(continueList(all,{}).map(p=>p.id)).toEqual(['n2-01','a']);
 });
 test('listening episode comes first (most recent first), then next unheard after a finished one',()=>{
  const progress:RadioProgress={'n2-01':{pos:9,furthest:10,at:5},'a':{pos:2,furthest:3,at:9}};
  expect(continueList(all,progress).map(p=>p.id)).toEqual(['a','n2-02']);
 });
 test('finished last episode of a group yields nothing for it; limit applies',()=>{
  const progress:RadioProgress={'a':{pos:9,furthest:10,at:1},'b':{pos:9,furthest:10,at:2}};
  expect(continueList(all,progress).map(p=>p.id)).toEqual(['n2-01']);
  expect(continueList(all,{},1)).toHaveLength(1);
 });
 test('default limit 6',()=>{
  const many=Array.from({length:9},(_,i)=>ep(`n2-${i}`,4,{collection:`g${i}`,link:true}));
  expect(continueList(many,{})).toHaveLength(6);
 });
});
describe('parseRadioProgress',()=>{
 test('keeps valid records, clamps, migrates heard, drops junk',()=>{
  expect(parseRadioProgress({a:{pos:3,furthest:5,at:7}})).toEqual({a:{pos:3,furthest:5,at:7}});
  expect(parseRadioProgress({a:{heard:4,at:1}})).toEqual({a:{pos:0,furthest:4,at:1}});
  expect(parseRadioProgress({a:{pos:-3,furthest:2.7,at:'x'}})).toEqual({a:{pos:0,furthest:2,at:0}});
  expect(parseRadioProgress({a:{pos:9,furthest:2,at:1}}).a).toEqual({pos:9,furthest:9,at:1});
  expect(parseRadioProgress({a:null,b:'x',c:{pos:NaN,furthest:Infinity}})).toEqual({});
  expect(parseRadioProgress('junk')).toEqual({});expect(parseRadioProgress([1,2])).toEqual({});expect(parseRadioProgress(null)).toEqual({});
 });
});
describe('resumeIndex',()=>{
 test('listening resumes at saved pos (clamped); new and just-finished start at 0; a done episode being relistened resumes at pos',()=>{
  expect(resumeIndex(all[0],{'n2-01':{pos:4,furthest:5,at:1}})).toBe(4);
  expect(resumeIndex(all[0],{'n2-01':{pos:40,furthest:5,at:1}})).toBe(9);
  expect(resumeIndex(all[0],{})).toBe(0);
  expect(resumeIndex(all[0],{'n2-01':{pos:0,furthest:10,at:1}})).toBe(0);
  // 최종 검토 I1: 다 들은 회차를 다시 듣다 멈춤(pos>0) → 그 자리부터
  expect(resumeIndex(all[0],{'n2-01':{pos:7,furthest:10,at:1}})).toBe(7);
 });
});
describe('continueList extra',()=>{
 test('every listening episode first (most recent first), then next after the furthest finished one',()=>{
  const progress:RadioProgress={'n2-01':{pos:0,furthest:10,at:1},'n2-02':{pos:2,furthest:3,at:4},'n2-03':{pos:1,furthest:2,at:8},'a':{pos:0,furthest:10,at:2}};
  expect(continueList(all,progress).map(p=>p.id)).toEqual(['n2-03','n2-02','b']);
 });
});
describe('newEpisodes',()=>{
 test('only unheard episodes, newest (last in list) first, limit 5',()=>{
  const progress:RadioProgress={'n2-02':{pos:0,furthest:1,at:1}};
  expect(newEpisodes(all,progress).map(p=>p.id)).toEqual(['b','a','n2-03','n2-01']);
  expect(newEpisodes(all,{},2).map(p=>p.id)).toEqual(['b','a']);
 });
});
describe('pillLabel',()=>{
 test('labels',()=>{
  expect(pillLabel({state:'new',remainingSec:180,totalSec:180})).toBe('3분');
  expect(pillLabel({state:'listening',remainingSec:120,totalSec:300})).toBe('2분 남음');
  expect(pillLabel({state:'done',remainingSec:0,totalSec:300})).toBe('다 들음');
  expect(pillLabel({state:'listening',remainingSec:40,totalSec:300})).toBe('1분 미만');
  expect(pillLabel({state:'new',remainingSec:30,totalSec:30})).toBe('1분 미만');
 });
});
describe('timeLabels',()=>{
 test('elapsed and negative remaining',()=>{
  expect(timeLabels(23,180)).toEqual({elapsed:'0:23',remaining:'-2:37'});
  expect(timeLabels(0,0)).toEqual({elapsed:'0:00',remaining:'-0:00'});
  expect(timeLabels(200,180).remaining).toBe('-0:00');
  expect(timeLabels(-5,60).elapsed).toBe('0:00');
  expect(timeLabels(3725,4000).elapsed).toBe('62:05');
 });
});
describe('segmentBounds',()=>{
 test('count gives equal boundaries from 0 to 1',()=>{
  expect(segmentBounds(4)).toEqual([0,.25,.5,.75,1]);
  expect(segmentBounds(0)).toEqual([0,1]);
 });
 test('durations are proportional; zero total falls back to equal',()=>{
  expect(segmentBounds([1,1,2])).toEqual([0,.25,.5,1]);
  expect(segmentBounds([0,0])).toEqual([0,.5,1]);
 });
});
describe('nextInQueue',()=>{
 const program={episodes:all.slice(0,3)};
 test('episodes after current',()=>{
  expect(nextInQueue(program,'n2-01').map(p=>p.id)).toEqual(['n2-02','n2-03']);
  expect(nextInQueue(program,'n2-03')).toEqual([]);
  expect(nextInQueue(program,'zzz')).toEqual([]);
 });
});

// #LJ2AU: 재생 시간·막대가 문장마다 뛰지 않고 문장 안에서도 흘러간다.
describe('playerClock within a sentence',()=>{
 test('adds the played part of the current sentence to its start',()=>{
  const p=ep('a',10); // 180초, 문장마다 18초
  expect(playerClock(p,1).positionSec).toBe(18);
  expect(playerClock(p,1,.5).positionSec).toBe(27);
  expect(playerClock(p,1,.5).elapsed).toBe('0:27');
  expect(playerClock(p,9,1).positionSec).toBe(180);
  expect(playerClock(p,1,-3).positionSec).toBe(18);
  expect(playerClock(p,1,7).positionSec).toBe(36);
  expect(playerClock(p,1,NaN).positionSec).toBe(18);
 });
 test('clipFraction: position over duration, clamped; unknown duration = 0',()=>{
  expect(clipFraction(2500,5000)).toBe(.5);
  expect(clipFraction(6000,5000)).toBe(1);
  expect(clipFraction(-1,5000)).toBe(0);
  expect(clipFraction(1000,0)).toBe(0);
 });
});

// #BWBS4: 반복(끔 · 한 편 · 목록).
describe('repeat',()=>{
 const program={episodes:all.slice(0,3)};
 test('off: next episode only while autoNext is on; nothing after the last',()=>{
  expect(nextAfterFinish(program,'n2-01',{autoNext:true,repeat:'off'})?.id).toBe('n2-02');
  expect(nextAfterFinish(program,'n2-01',{autoNext:false,repeat:'off'})).toBeUndefined();
  expect(nextAfterFinish(program,'n2-03',{autoNext:true,repeat:'off'})).toBeUndefined();
 });
 test('one: the same episode again, even with autoNext off',()=>{
  expect(nextAfterFinish(program,'n2-02',{autoNext:false,repeat:'one'})?.id).toBe('n2-02');
  expect(nextAfterFinish(program,'n2-03',{autoNext:true,repeat:'one'})?.id).toBe('n2-03');
 });
 test('all: next, and after the last back to the first, forever',()=>{
  expect(nextAfterFinish(program,'n2-01',{autoNext:false,repeat:'all'})?.id).toBe('n2-02');
  expect(nextAfterFinish(program,'n2-03',{autoNext:true,repeat:'all'})?.id).toBe('n2-01');
  expect(nextAfterFinish({episodes:[ep('solo')]},'solo',{autoNext:true,repeat:'all'})?.id).toBe('solo');
  expect(nextAfterFinish(program,'zzz',{autoNext:true,repeat:'all'})).toBeUndefined();
 });
 test('queue list wraps around for 목록 반복',()=>{
  expect(queueAfter(program,'n2-02','off').map(p=>p.id)).toEqual(['n2-03']);
  expect(queueAfter(program,'n2-02','all').map(p=>p.id)).toEqual(['n2-03','n2-01']);
  expect(queueAfter(program,'n2-02','one').map(p=>p.id)).toEqual(['n2-03']);
 });
 test('button cycles off → one → all → off',()=>{
  expect(nextRepeat('off')).toBe('one');expect(nextRepeat('one')).toBe('all');expect(nextRepeat('all')).toBe('off');
 });
});
describe('scrollHideReducer',()=>{
 const base={contentHeight:2000,viewport:600};
 const step=(s:{hidden:boolean;acc:number},y:number,dy:number)=>scrollHideReducer(s,{y,dy,...base});
 test('threshold constant is 12',()=>expect(SCROLL_HIDE_PX).toBe(12));
 test('jitter under 12px does not toggle',()=>{
  let s={hidden:false,acc:0};
  s=step(s,100,5);s=step(s,105,5);
  expect(s.hidden).toBe(false);
  s=step(s,110,-3);s=step(s,107,4);
  expect(s.hidden).toBe(false);
 });
 test('same direction beyond 12px hides, upward beyond 12px shows',()=>{
  let s={hidden:false,acc:0};
  s=step(s,100,8);s=step(s,108,8);
  expect(s.hidden).toBe(true);
  s=step(s,100,-8);expect(s.hidden).toBe(true);
  s=step(s,92,-8);expect(s.hidden).toBe(false);
 });
 test('direction change resets accumulator',()=>{
  let s={hidden:false,acc:0};
  s=step(s,100,10);s=step(s,110,-5);
  expect(s.acc).toBe(-5);
  s=step(s,105,10);
  expect(s.acc).toBe(10);expect(s.hidden).toBe(false);
 });
 test('top and bottom edges force visible',()=>{
  expect(step({hidden:true,acc:7},0,-2)).toEqual({hidden:false,acc:0});
  expect(step({hidden:true,acc:7},-20,-2)).toEqual({hidden:false,acc:0});
  expect(step({hidden:true,acc:0},1400,20)).toEqual({hidden:false,acc:0});
  expect(scrollHideReducer({hidden:true,acc:0},{y:0,dy:30,contentHeight:500,viewport:600})).toEqual({hidden:false,acc:0});
 });
 test('zero movement keeps state',()=>{
  expect(step({hidden:true,acc:4},300,0)).toEqual({hidden:true,acc:4});
 });
});
describe('coverTint',()=>{
 test('known ids give a hex; unknown ids use the same fallback cover that is drawn (radioCoverKey)',()=>{
  expect(coverTint('n2-01')).toMatch(/^#[0-9A-Fa-f]{6}$/);
  expect(coverTint('program:n2')).toBe('#2E3B5E');
  expect(coverTint('nope')).toMatch(/^#[0-9A-Fa-f]{6}$/);
  expect(coverTint('nope')).toBe(coverTint(radioCoverKey('nope')));
  expect(coverTint('nope')).not.toBe(coverTint('n2-01'));
 });
});
