// 11/19 유튜버 연습: 순수 계산(대본 시간·속도·머뭇거림·빠뜨린 곳·시간 넘기기 전환·저장 값 읽기).
import {clock,estimateSeconds,findHesitations,findSkipped,importAsMine,lineAt,linePieces,paceLabel,parseCreatorState,partTimings,partsFromTimed,positionForUnits,
 practiceStreak,promptLines,readAloudMarks,readFrontier,shouldSwitchToTime,SILENT_SWITCH_MS,FIRST_RESULT_GRACE_MS,speechUnits,syllablesPerMinute,takeStats,timedUnits,
 unitsBefore,emptyState,DEFAULT_PREFS,type CreatorScript} from '../features/creator/creatorModel';

const SCRIPT='퇴근하고 딱 1시간, 저는 매일 코딩을 해요. 오늘이 30일째예요. 회사 끝나면 솔직히 너무 피곤하죠. 그래서 규칙을 하나만 정했어요. 노트북을 켜고, 타이머 1시간.';

describe('script time and pace',()=>{
 test('speechUnits counts Hangul syllables, half the letters of a latin/number word, skips [inaudible]',()=>{
  expect(speechUnits('안녕하세요')).toBe(5);
  expect(speechUnits('VS Code 3개')).toBe(1+2+1+1);
  expect(speechUnits('음 [inaudible] 좋아요')).toBe(4);
 });
 test('estimateSeconds at 320 syllables a minute; parts and the 60 s check',()=>{
  expect(estimateSeconds('가'.repeat(320))).toBe(60);
  expect(estimateSeconds('가'.repeat(160))).toBe(30);
  expect(estimateSeconds('')).toBe(0);
  const t=partTimings([{id:'a',label:'훅',text:'가'.repeat(32)},{id:'b',label:'본론',text:'가'.repeat(200)},{id:'c',label:'마무리',text:'가'.repeat(40)}]);
  expect(t.parts.map(p=>p.seconds)).toEqual([6,38,8]);
  expect(t.total).toBe(51);expect(t.fits).toBe(true);
  expect(partTimings([{id:'a',text:'가'.repeat(400)}]).fits).toBe(false);
 });
 test('syllables per minute from what was heard; too short is not measured',()=>{
  expect(syllablesPerMinute('가'.repeat(160),30)).toBe(320);
  expect(syllablesPerMinute('가나다',2)).toBeNull();
  expect(syllablesPerMinute('',30)).toBeNull();
  expect(paceLabel(318)).toBe('적당해요');expect(paceLabel(250)).toBe('느려요');expect(paceLabel(400)).toBe('빨라요');
 });
 test('clock',()=>{expect(clock(58)).toBe('0:58');expect(clock(61.4)).toBe('1:01')});
});

describe('prompter lines and karaoke',()=>{
 const parts=[{id:'p1',label:'훅',text:'퇴근하고 딱 1시간, 저는 매일 코딩을 해요. 오늘이 30일째예요.'},{id:'p2',label:'본론',text:'회사 끝나면 솔직히 너무 피곤하죠.'}];
 test('one line per sentence, offsets into one source',()=>{
  const {source,lines}=promptLines(parts);
  expect(lines.map(l=>l.text)).toEqual(['퇴근하고 딱 1시간, 저는 매일 코딩을 해요.','오늘이 30일째예요.','회사 끝나면 솔직히 너무 피곤하죠.']);
  for(const l of lines)expect(source.slice(l.start,l.end)).toBe(l.text);
  expect(lines[2].partId).toBe('p2');
 });
 test('readAloudMarks drives the current line and white words (reused from speaking)',()=>{
  const {source,lines}=promptLines(parts);
  const marks=readAloudMarks(source,'퇴근하고 딱 1시간 저는 매일 코딩을 해요');
  const pos=readFrontier(marks);
  expect(lineAt(lines,pos)).toBe(1);
  const first=linePieces(lines[0],marks);
  expect(first.filter(p=>p.kind==='read').map(p=>p.text).join('|')).toContain('퇴근하고');
  const second=linePieces(lines[1],marks);
  expect(second.every(p=>p.kind==='rest')).toBe(true);
 });
 test('time mode: units → position, and moves on with time from a base',()=>{
  const {source}=promptLines(parts);
  expect(positionForUnits(source,0)).toBe(0);
  const p=positionForUnits(source,4);expect(source.slice(0,p)).toBe('퇴근하고');
  expect(unitsBefore(source,p)).toBe(4);
  expect(timedUnits(10,30000,320)).toBe(170);
  expect(timedUnits(10,-5,320)).toBe(10);
 });
});

describe('switching from voice follow to timed scroll',()=>{
 const t0=1_000_000;
 test('failure switches at once',()=>{expect(shouldSwitchToTime({startedAt:t0,lastResultAt:null,now:t0+10,failed:true})).toBe(true)});
 test('no first result: waits the silent time plus a grace',()=>{
  expect(shouldSwitchToTime({startedAt:t0,lastResultAt:null,now:t0+SILENT_SWITCH_MS+FIRST_RESULT_GRACE_MS-1,failed:false})).toBe(false);
  expect(shouldSwitchToTime({startedAt:t0,lastResultAt:null,now:t0+SILENT_SWITCH_MS+FIRST_RESULT_GRACE_MS+1,failed:false})).toBe(true);
 });
 test('results then silence: switches after the silent time; paused time does not count',()=>{
  expect(shouldSwitchToTime({startedAt:t0,lastResultAt:t0+2000,now:t0+2000+SILENT_SWITCH_MS-1,failed:false})).toBe(false);
  expect(shouldSwitchToTime({startedAt:t0,lastResultAt:t0+2000,now:t0+2000+SILENT_SWITCH_MS+1,failed:false})).toBe(true);
  expect(shouldSwitchToTime({startedAt:t0,lastResultAt:t0+2000,now:t0+2000+SILENT_SWITCH_MS+1,failed:false,pausedMs:5000})).toBe(false);
 });
});

describe('review',()=>{
 test('hesitations: gaps over 1.2 s and kept fillers, sorted, one per moment',()=>{
  const h=findHesitations([
   {text:'퇴근하고',startMs:0,endMs:600},{text:'음',startMs:700,endMs:900},{text:'딱',startMs:2500,endMs:2700},
   {text:'한',startMs:2800,endMs:3000},{text:'시간',startMs:3100,endMs:3500},{text:'어…',startMs:9000,endMs:9300},
  ]);
  expect(h).toEqual([{atSec:0.7,kind:'filler',word:'음'},{atSec:3.5,kind:'pause'},{atSec:9,kind:'filler',word:'어…'}]);
  expect(findHesitations([{text:'그',startMs:0,endMs:100},{text:'래서',startMs:200,endMs:400}])).toEqual([]);
 });
 test('skipped parts come from readAloudMarks, with an approximate time',()=>{
  const heard='퇴근하고 딱 1시간 저는 매일 코딩을 해요 오늘이 30일째예요 그래서 규칙을 하나만 정했어요 노트북을 켜고 타이머 1시간';
  const s=findSkipped(SCRIPT,heard,40);
  expect(s.length).toBe(1);
  expect(s[0].text).toContain('회사 끝나면');
  expect(s[0].atSec).toBeGreaterThan(8);expect(s[0].atSec).toBeLessThan(25);
  expect(findSkipped(SCRIPT,'',40)).toEqual([]);
 });
 test('takeStats: without recognition only the reason is kept',()=>{
  expect(takeStats({source:SCRIPT,heard:'',segments:[],seconds:30,recognized:false,reason:'권한 없음',followMode:'time'})).toEqual({recognized:false,reason:'권한 없음',skipped:[],hesitations:[],followMode:'time'});
  const ok=takeStats({source:SCRIPT,heard:SCRIPT,segments:[],seconds:20,recognized:true,followMode:'voice'});
  expect(ok.recognized).toBe(true);expect(ok.skipped).toEqual([]);expect(ok.spm).toBe(syllablesPerMinute(SCRIPT,20));
  expect(takeStats({source:SCRIPT,heard:'  ',segments:[],seconds:20,recognized:true,followMode:'voice'}).reason).toBe('목소리를 알아듣지 못했어요.');
 });
});

describe('scripts',()=>{
 test('timed captions are joined until a sentence ends, keeping the first time',()=>{
  const p=partsFromTimed([{start:0,text:'알람 없이 다섯 시에'},{start:2.4,text:'일어난 지 백일째예요.'},{start:4.2,text:'처음 한 달은 정말 힘들었어요.'}]);
  expect(p.map(x=>[x.at,x.text])).toEqual([[0,'알람 없이 다섯 시에 일어난 지 백일째예요.'],[4,'처음 한 달은 정말 힘들었어요.']]);
 });
 test('importAsMine keeps the lines and the source, drops times, new ids',()=>{
  const f:CreatorScript={id:'s1',title:'아침 5시',kind:'follow',parts:[{id:'p1',text:'안녕',at:3}],source:{videoId:'abcdefghijk',via:'captions'},createdAt:'2026-11-19T00:00:00.000Z',updatedAt:'2026-11-19T00:00:00.000Z'};
  const m=importAsMine(f);
  expect(m.kind).toBe('mine');expect(m.id).not.toBe('s1');expect(m.parts[0]).toEqual({id:expect.any(String),text:'안녕'});expect(m.source?.videoId).toBe('abcdefghijk');
 });
 test('practice streak, today and this week (local days)',()=>{
  const now=new Date(2026,10,19,21,0);
  const at=(d:number,h=9)=>({at:new Date(2026,10,d,h).toISOString()});
  expect(practiceStreak([at(19),at(18),at(17),at(15)],now)).toEqual({days:3,today:1,week:3});
  expect(practiceStreak([at(18),at(17)],now).days).toBe(2);
  expect(practiceStreak([at(16)],now).days).toBe(0);
 });
});

describe('storage',()=>{
 const script={id:'s1',title:'내 첫 쇼츠',kind:'mine',parts:[{id:'p1',label:'훅',text:'안녕하세요'}],createdAt:'2026-11-19T00:00:00.000Z',updatedAt:'2026-11-19T00:00:00.000Z'};
 const take={id:'t1',scriptId:'s1',scriptTitle:'내 첫 쇼츠',kind:'mine',n:1,at:'2026-11-19T12:00:00.000Z',seconds:52,saved:true,sizeBytes:120e6,
  stats:{recognized:true,spm:318,skipped:[{text:'노트북을',atSec:19}],hesitations:[{atSec:12,kind:'filler',word:'음'}],followMode:'voice'},upload:{at:'2026-11-19T12:40:00.000Z',visibility:'public'}};
 test('empty and broken values',()=>{
  expect(parseCreatorState(null)).toEqual({state:emptyState(),readable:true});
  expect(parseCreatorState('{oops')).toEqual({state:emptyState(),readable:false});
  expect(parseCreatorState(JSON.stringify({v:2,scripts:[]})).readable).toBe(false);
 });
 test('a good v1 value round-trips; bad rows and duplicates are dropped; prefs are clamped',()=>{
  const raw=JSON.stringify({v:1,scripts:[script,script,{id:'x',kind:'other'}],takes:[take,{...take,id:'t2',seconds:-1}],prefs:{size:999,follow:'manual',countdown:false,spm:300}});
  const {state,readable}=parseCreatorState(raw);
  expect(readable).toBe(true);
  expect(state.scripts).toEqual([script]);
  expect(state.takes).toEqual([take]);
  expect(state.prefs).toEqual({size:DEFAULT_PREFS.size,follow:'manual',countdown:false,spm:300});
 });
 test('follow scripts need a source and follow takes never keep an upload record (privacy)',()=>{
  const follow={...script,id:'f1',kind:'follow'};
  expect(parseCreatorState(JSON.stringify({v:1,scripts:[follow],takes:[]})).state.scripts).toEqual([]);
  const withSource={...follow,source:{videoId:'abcdefghijk',via:'ai',originalSeconds:58}};
  expect(parseCreatorState(JSON.stringify({v:1,scripts:[withSource],takes:[]})).state.scripts).toEqual([withSource]);
  const ft={...take,kind:'follow'};
  expect(parseCreatorState(JSON.stringify({v:1,scripts:[],takes:[ft]})).state.takes[0].upload).toBeUndefined();
 });
 test('migration: a v0 array of scripts becomes v1 with no takes',()=>{
  const {state,readable}=parseCreatorState(JSON.stringify([script]));
  expect(readable).toBe(true);expect(state.v).toBe(1);expect(state.scripts).toEqual([script]);expect(state.takes).toEqual([]);
 });
});
