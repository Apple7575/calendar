// BL-34 (lead's decision #41): the Lock Screen countdown card. Swift cannot compile on Windows, so besides the JS this
// checks that the two Swift copies of FocusActivityAttributes stay identical, that the JSON the app sends has exactly the
// fields Swift decodes, and mirrors the module's start / update / end decision.
import fs from 'fs';
import path from 'path';
import {skipBookBreak,startBookTimer,takeEarnedBreak,type BookTimer} from '../lib/bookStudy';
import {focusActivityPayload,focusActivityState,focusGoalLabel,focusGoalWords,syncFocusActivity,type FocusActivity} from '../lib/focusActivity';
import {adjustBookTimer} from '../lib/bookStudy';
import {emptyData,routineDay,type RoutineData} from '../lib/routineModel';
import {claimFocusPlan,focusClockLag,focusRoundProgress,focusRunCredit} from '../lib/focusRamp';
import {focusJourney,journeyGoal} from '../lib/focusJourney';
import {bookDisplaySeconds} from '../lib/bookTimerTime';
import {PROPOSED_MONEY_RATES,startMoneyRewards} from '../lib/moneyRewards';
jest.mock('../lib/supabase',()=>({supabase:{}}));

// Windows checkouts with core.autocrlf get CRLF; the checks below look for a plain newline (Sophie review).
const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8').replace(/\r\n/g,'\n');
const moduleSwift=read('modules/routine-live-activity/ios/RoutineLiveActivityModule.swift');
const widgetSwift=read('targets/widget/FocusActivityWidget.swift');
const at=1_700_000_000_000;
const timer=(over:Partial<BookTimer>={}):BookTimer=>({id:'t',subject:'수능',startedAt:new Date(at).toISOString(),phase:'focus',endsAt:at+25*60000,remaining:1500,running:true,targetSeconds:1500,focusElapsed:0,focusResumedAt:at,...over});
const card=(t?:BookTimer,now=at)=>focusActivityState({...emptyData(),bookTimer:t},now);

describe('what the card shows',()=>{
 test('a plain focus timer: subject, end time, no goal words',()=>{
  expect(card(timer())).toEqual({subject:'수능',phase:'focus',running:true,endsAt:at+25*60000,remaining:0,goal:null,doneGoal:null});
 });
 test('rest: no goal; paused: the seconds the app clock shows',()=>{
  expect(card(timer({phase:'break',endsAt:at+60000,remaining:60}))).toMatchObject({phase:'break',goal:null});
  const paused=timer({running:false,remaining:754});
  expect(card(paused)).toMatchObject({running:false,remaining:bookDisplaySeconds(paused,at)});
 });
 test('no card: no timer, idle, choosing what comes next, no subject, broken end',()=>{
  for(const t of [undefined,timer({phase:'idle'}),timer({awaitingChoice:true}),timer({subject:'  '}),timer({endsAt:NaN})])expect(card(t)).toBeNull();
 });
 test('long subjects are cut',()=>{
  expect(card(timer({subject:' '+'가'.repeat(60)+' '}))!.subject).toHaveLength(40);
 });
 test('the same card gives the same text, so the gate does not call again for nothing (also a second later while running)',()=>{
  expect(focusActivityPayload(card(timer()))).toBe(focusActivityPayload(card(timer())));
  expect(focusActivityPayload(card(timer(),at+1000))).toBe(focusActivityPayload(card(timer(),at+5000)));
  expect(focusActivityPayload(null)).toBeNull();
 });
});

describe('the same clock and the same words as the big timer (Felix review, #34 #35)',()=>{
 // Same steps as focusClockLag.test.ts: stage 1 focus, rest at 150 s (30 s over), back at 160 s, so stage 2 runs 30 s late.
 const key=routineDay(new Date(at)),s=(n:number)=>at+n*1000;
 const running=()=>startBookTimer(claimFocusPlan(startMoneyRewards(emptyData(),key,'w',PROPOSED_MONEY_RATES,new Date(at)),'plan','수능','기출 1번',at),'run','수능',at,120,'output');
 const rested=():RoutineData=>skipBookBreak(takeEarnedBreak(running(),s(150)),'run','run2',s(160));
 test('after a rest in stages 1-4 the card ends when the app clock does: endsAt + lag',()=>{
  const d=rested(),lag=focusClockLag(d,s(200));
  expect(lag).toBeGreaterThan(0);
  expect(focusActivityState(d,s(200))!.endsAt).toBe(d.bookTimer!.endsAt+lag*1000);
 });
 test('paused after a rest: the same seconds as the app clock (display + lag)',()=>{
  const d=rested(),p:RoutineData={...d,bookTimer:{...d.bookTimer!,running:false}};
  expect(focusActivityState(p,s(200))!.remaining).toBe(bookDisplaySeconds(p.bookTimer!,s(200))+focusClockLag(p,s(200)));
 });
 test('goal words: the same "다음 N분까지" as the app, from the same journey',()=>{
  const d=rested(),now=s(200);
  const round=focusRoundProgress(d,Math.max(0,focusRunCredit(d,now)-focusClockLag(d,now)),now);
  const app=journeyGoal(focusJourney(round.studied,round.required));
  expect(focusGoalLabel(d,now)).toBe('다음 5분까지');
  expect(app.startsWith(focusGoalLabel(d,now)!)).toBe(true);
  expect(focusActivityState(d,now)!.goal).toBe('다음 5분까지');
 });
 test('a plain timer (not staged) has no goal words',()=>expect(focusGoalLabel({...emptyData(),bookTimer:timer()},at)).toBeNull());
 test('what the card says once the mark passes: the stage just reached (Felix B)',()=>{
  expect(focusGoalWords(rested(),s(200))).toEqual({goal:'다음 5분까지',doneGoal:'5분 달성'});
 });
 test('a time adjustment moves the end away from the mark: no words, the card says only "집중 중" (Felix A)',()=>{
  const d=rested(),moved=adjustBookTimer(d,300,s(200));
  expect(moved.bookTimer!.endsAt).not.toBe(d.bookTimer!.endsAt);
  expect(focusGoalWords(moved,s(200))).toEqual({goal:null,doneGoal:null});
  expect(focusActivityState(moved,s(200))).toMatchObject({goal:null,doneGoal:null});
 });
});

describe('sending it',()=>{
 test('calls run in order and a failure is swallowed',async()=>{
  const seen:(string|null)[]=[];
  const module={isSupported:async()=>true,sync:jest.fn(async(p:string|null)=>{await new Promise(r=>setTimeout(r,p==='a'?20:0));if(p==='bad')throw Error('x');seen.push(p)})};
  await Promise.all([syncFocusActivity('a',module),syncFocusActivity('bad',module),syncFocusActivity(null,module)]);
  expect(seen).toEqual(['a',null]);
 });
 test('no module (web, jest, older builds): nothing happens',async()=>{
  await expect(syncFocusActivity('a',null)).resolves.toBeUndefined();
 });
});

describe('the Swift side',()=>{
 const block=(src:string)=>{const start=src.indexOf('struct FocusActivityAttributes: ActivityAttributes {');const end=src.indexOf('\n}\n',start);return src.slice(start,end+2)};
 test('both copies of FocusActivityAttributes are the same, word for word',()=>{
  expect(block(moduleSwift).length).toBeGreaterThan(100);
  expect(block(moduleSwift)).toBe(block(widgetSwift));
 });
 test('the JSON the app sends has exactly the fields Swift decodes',()=>{
  const input=moduleSwift.slice(moduleSwift.indexOf('struct FocusActivityInput: Decodable {'),moduleSwift.indexOf('}',moduleSwift.indexOf('struct FocusActivityInput')));
  const fields=[...input.matchAll(/let (\w+):/g)].map(m=>m[1]).sort();
  const sample:FocusActivity=card(timer())!;
  expect(fields).toEqual(Object.keys(sample).sort());
 });
 test('wrapped three ways, no push, ends with the card gone at once',()=>{
  expect(moduleSwift).toContain('#if canImport(ActivityKit)');
  expect(moduleSwift.match(/if #available\(iOS 16\.2, \*\)/g)!.length).toBe(3);
  expect(moduleSwift).toContain('@available(iOS 16.2, *)\nenum FocusActivityController');
  expect(moduleSwift).toContain('@available(iOS 16.2, *)\nenum RoutineStepActivityController');
  expect(read('modules/routine-live-activity/ios/RoutineLiveActivity.podspec')).toContain("s.weak_frameworks = 'ActivityKit'");
  expect(moduleSwift).toContain('pushType: nil');
  expect(moduleSwift).toContain('await activity.end(nil, dismissalPolicy: .immediate)');
  expect(moduleSwift).toContain('_ = try? Activity.request(');
 });
 test('past the mark: "N분 달성 · 계속 집중 중", or "목표 시간 지남" with no stage words (Felix B)',()=>{
  expect(widgetSwift).toContain('if stale { return "\\(state.doneGoal ?? "목표 시간 지남") · 계속 집중 중" }');
  expect(moduleSwift).toContain('doneGoal: input.doneGoal.map { String($0.prefix(30)) })');
 });
 test('June review: paused number secondary, long timers scale down, past the goal says so with "+"',()=>{
  expect(widgetSwift).toContain('Text(pausedText(state.remaining)).foregroundStyle(.secondary)');
  expect(widgetSwift.match(/\.lineLimit\(1\)\.minimumScaleFactor\(0\.7\)|\.lineLimit\(1\)\s+\.minimumScaleFactor\(0\.7\)/g)!.length).toBe(3);
  expect(widgetSwift).toContain('Text("+") + Text(state.endsAt, style: .timer)');
  expect(moduleSwift).toContain('staleDate: input.phase == "focus" && input.running ? state.endsAt : nil');
  expect(widgetSwift).not.toMatch(/8B72E8/i);
 });
 test('paused past the goal shows "+m:ss" like the app (mirror of pausedText)',()=>{
  const pausedText=(n:number)=>(n<0?'+':'')+Math.floor(Math.abs(n)/60)+':'+String(Math.abs(n)%60).padStart(2,'0');
  expect([pausedText(754),pausedText(-65),pausedText(0)]).toEqual(['12:34','+1:05','0:00']);
  expect(widgetSwift).toContain('return (seconds < 0 ? "+" : "") + String(format: "%d:%02d", value / 60, value % 60)');
 });
 test('the widget draws it and the bundle lists it; the app allows Live Activities; no new entitlement',()=>{
  expect(widgetSwift).toContain('ActivityConfiguration(for: FocusActivityAttributes.self)');
  expect(read('targets/widget/index.swift')).toMatch(/StreakWidget\(\)[\s\S]{0,200}FocusActivityWidget\(\)/);
  const app=JSON.parse(read('app.json'));
  expect(app.expo.ios.infoPlist.NSSupportsLiveActivities).toBe(true);
  expect(JSON.stringify(app.expo.ios.entitlements??{})).not.toMatch(/aps-environment|push/i);
  expect(read('targets/widget/expo-target.config.js')).not.toMatch(/aps-environment/);
 });
});

describe('mirror of FocusActivityController.sync: what happens to the cards already up',()=>{
 type Action=['end',string]|['update',string]|['request',string];
 // Mirrors the Swift: nil or bad input ends all; a card for the same subject is updated and others ended; else end all and start one.
 function plan(current:string[],input:FocusActivity|null):Action[]{
  if(!input||(input.phase!=='focus'&&input.phase!=='break'))return current.map(s=>['end',s]);
  const same=current.indexOf(input.subject);
  if(same>=0)return [...current.filter((_,i)=>i!==same).map(s=>['end',s] as Action),['update',input.subject]];
  return [...current.map(s=>['end',s] as Action),['request',input.subject]];
 }
 const focus=card(timer())!;
 test('nothing up: start one; the same subject: update it; another subject: end it and start',()=>{
  expect(plan([],focus)).toEqual([['request','수능']]);
  expect(plan(['수능'],focus)).toEqual([['update','수능']]);
  expect(plan(['영어'],focus)).toEqual([['end','영어'],['request','수능']]);
 });
 test('timer gone: every card ends; two left over by mistake: one stays and is updated',()=>{
  expect(plan(['수능','영어'],null)).toEqual([['end','수능'],['end','영어']]);
  expect(plan(['영어','수능'],focus)).toEqual([['end','영어'],['update','수능']]);
 });
 test('the Swift keeps that order',()=>{
  const sync=moduleSwift.slice(moduleSwift.indexOf('static func sync('),moduleSwift.indexOf('private static func end('));
  const i=(s:string)=>sync.indexOf(s);
  expect(i('for activity in current { await end(activity) }\n      return')).toBeGreaterThan(0);
  expect(i('if let same = current.first(where: { $0.attributes.subject == input.subject })')).toBeGreaterThan(i('let content = ActivityContent('));
  expect(i('await same.update(content)')).toBeLessThan(i('_ = try? Activity.request('));
 });
});
