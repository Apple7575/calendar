// BL-97: the routine step Lock Screen card. Swift cannot be compiled here, so this pins the rules in the TS mirror and checks
// that the two Swift copies of the attributes match and that the card says the same words.
import fs from 'fs';
import path from 'path';
import type {BookTimer} from '../lib/bookStudy';
import {startGuidedStep,pauseGuidedStep} from '../lib/dailyPlan';
import {emptyData,withDay,type MorningStep,type RoutineData} from '../lib/routineModel';
import {routineStepActivityPayload,routineStepActivityState,routineStepCard,routineStepLine,syncRoutineStepActivity} from '../lib/routineStepActivity';

const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8').replace(/\r\n/g,'\n');
const moduleSwift=read('modules/routine-live-activity/ios/RoutineLiveActivityModule.swift');
const widgetSwift=read('targets/widget/RoutineStepActivityWidget.swift');
const D='2026-11-09',at=1_700_000_000_000;
const step=(id:string,title:string,minimum=true):MorningStep=>({id,title,detail:'',minimum,minutes:10});
const base=(over:Partial<RoutineData>={}):RoutineData=>({...emptyData(),morningSteps:[step('a','씻기'),step('b','복약 확인'),step('c','아침 운동')],...over});
const running=(id:string,data=base())=>startGuidedStep(data,D,'morning',id,at);
const checks=(data:RoutineData,morning:boolean[])=>withDay(data,D,d=>({...d,morning}));
const focus=(over:Partial<BookTimer>={}):BookTimer=>({id:'t',subject:'수능',startedAt:new Date(at).toISOString(),phase:'focus',endsAt:at+60000,remaining:60,running:true,targetSeconds:60,focusElapsed:0,focusResumedAt:at,...over});

describe('what the card shows',()=>{
 test('a running step: its name, the next step, the end time',()=>{
  expect(routineStepActivityState(running('a'),D)).toEqual({slot:'morning',step:'씻기',next:'복약 확인',running:true,endsAt:at+600000,remaining:0});
 });
 test('paused: the seconds the app clock shows, below 0 past the time',()=>{
  expect(routineStepActivityState(pauseGuidedStep(running('a'),D,at+100000),D)).toMatchObject({running:false,remaining:500});
  expect(routineStepActivityState(pauseGuidedStep(running('a'),D,at+620000),D)).toMatchObject({running:false,remaining:-20});
 });
 test('the last step has no next',()=>{
  expect(routineStepActivityState(checks(running('c'),[true,true,false]),D)!.next).toBeNull();
 });
 test('a step skipped earlier comes after the later steps, like the screen',()=>{
  expect(routineStepActivityState(running('b'),D)!.next).toBe('아침 운동');
  expect(routineStepActivityState(running('c'),D)!.next).toBe('씻기');
 });
 test("the day's level decides which steps are next",()=>{
  const data=base({morningSteps:[step('a','씻기'),step('b','독서',false),step('c','복약 확인')]});
  const at_level=(level:'full'|'min')=>withDay(running('a',data),D,d=>({...d,guidedLevels:{morning:level}}));
  expect(routineStepActivityState(at_level('min'),D)!.next).toBe('복약 확인');
  expect(routineStepActivityState(at_level('full'),D)!.next).toBe('독서');
 });
 test('the evening routine',()=>{
  const data=base({eveningSteps:[step('x','씻기'),step('y','화면 없이 쉬기')]});
  expect(routineStepActivityState(startGuidedStep(data,D,'evening','x',at),D)).toMatchObject({slot:'evening',step:'씻기',next:'화면 없이 쉬기'});
 });
 test('no card: no timer, another day, a step that is gone or already done, a broken end',()=>{
  expect(routineStepActivityState(base(),D)).toBeNull();
  expect(routineStepActivityState(running('a'),'2026-11-10')).toBeNull();
  expect(routineStepActivityState(withDay(running('a'),D,d=>({...d,guidedTimer:{...d.guidedTimer!,stepId:'gone'}})),D)).toBeNull();
  expect(routineStepActivityState(checks(running('a'),[true,false,false]),D)).toBeNull();
  expect(routineStepActivityState(withDay(running('a'),D,d=>({...d,guidedTimer:{...d.guidedTimer!,endsAt:NaN}})),D)).toBeNull();
 });
 test('BL-45 switch on: no step name leaves the app, in the next line either; the last step still says so',()=>{
  const hidden=routineStepActivityState(running('a'),D,{hideSubject:true})!;
  expect(hidden).toMatchObject({step:'루틴 단계',next:'루틴 단계'});
  expect(JSON.stringify(hidden)).not.toMatch(/씻기|복약/);
  expect(routineStepActivityState(checks(running('c'),[true,true,false]),D,{hideSubject:true})).toMatchObject({step:'루틴 단계',next:null});
  expect(routineStepCard(running('a'),D,at,{hideSubject:true})).toMatchObject({step:'루틴 단계'});
  expect(read('src/features/routine/SettingsHubScreen.tsx')).toContain("루틴 카드의 단계 이름은 '루틴 단계'로 보여요. 목표 위젯의 이유 줄은 사라져요.");
 });
 test('the medicine step never shows its name, on its own card or as the next step, with the switch off',()=>{
  const data=base({morningSteps:[step('wash','씻기'),step('medicine','복약 확인'),step('move','아침 운동')]});
  const before=routineStepActivityState(running('wash',data),D)!,during=routineStepActivityState(running('medicine',data),D)!;
  expect(before).toMatchObject({step:'씻기',next:'루틴 단계'});
  expect(during).toMatchObject({step:'루틴 단계',next:'아침 운동'});
  expect(JSON.stringify([before,during])).not.toContain('복약');
 });
 test('a step the user named the same way is only hidden by the switch, since only the id is known to be health',()=>{
  expect(routineStepActivityState(running('b'),D)!.step).toBe('복약 확인');
 });
 test('the same step gives the same text, so the gate does not send for nothing',()=>{
  expect(routineStepActivityPayload(routineStepActivityState(running('a'),D))).toBe(routineStepActivityPayload(routineStepActivityState(running('a'),D)));
 });
});

describe('one card on the Lock Screen (Diana 11/9)',()=>{
 test('focus or rest on: the routine card goes away, whether running or paused',()=>{
  for(const t of [focus(),focus({running:false,remaining:30}),focus({phase:'break'})])expect(routineStepCard({...running('a'),bookTimer:t},D,at)).toBeNull();
 });
 test('focus over or choosing what comes next: it comes back',()=>{
  expect(routineStepCard(running('a'),D,at)).toMatchObject({step:'씻기'});
  expect(routineStepCard({...running('a'),bookTimer:focus({phase:'idle'})},D,at)).toMatchObject({step:'씻기'});
  expect(routineStepCard({...running('a'),bookTimer:focus({awaitingChoice:true})},D,at)).toMatchObject({step:'씻기'});
 });
});

describe('the second line',()=>{
 test.each([
  [{next:'복약 확인',running:true},false,'다음: 복약 확인'],
  [{next:null,running:true},false,'마지막 단계 · 다음 없음'],
  [{next:'복약 확인',running:false},false,'일시정지 · 다음: 복약 확인'],
  [{next:null,running:false},false,'일시정지 · 마지막 단계'],
  [{next:'복약 확인',running:true},true,'시간 지남 · 마쳤으면 앱에서'],
  [{next:null,running:true},true,'시간 지남 · 마쳤으면 앱에서'],
 ])('%j stale=%s',(state,stale,text)=>expect(routineStepLine(state,stale)).toBe(text));
});

describe('sending',()=>{
 test('in order, never throws, nothing without the module',async()=>{
  const seen:(string|null)[]=[],module={syncRoutineStep:async(p:string|null)=>{seen.push(p)}};
  await Promise.all([syncRoutineStepActivity('a',module),syncRoutineStepActivity(null,module)]);
  expect(seen).toEqual(['a',null]);
  await expect(syncRoutineStepActivity('x',{syncRoutineStep:async()=>{throw new Error('no')}})).resolves.toBeUndefined();
  await expect(syncRoutineStepActivity('x',null)).resolves.toBeUndefined();
 });
});

describe('the Swift side',()=>{
 const block=(src:string)=>{const start=src.indexOf('struct RoutineStepActivityAttributes: ActivityAttributes {');const end=src.indexOf('\n}\n',start);return src.slice(start,end+2)};
 test('both copies of the attributes are the same, word for word, and not the focus type',()=>{
  expect(block(moduleSwift).length).toBeGreaterThan(100);
  expect(block(moduleSwift)).toBe(block(widgetSwift));
  expect(widgetSwift).toContain('ActivityConfiguration(for: RoutineStepActivityAttributes.self)');
 });
 test('the JSON the app sends has exactly the fields Swift decodes',()=>{
  const start=moduleSwift.indexOf('struct RoutineStepActivityInput: Decodable {'),input=moduleSwift.slice(start,moduleSwift.indexOf('}',start));
  const fields=[...input.matchAll(/let (\w+):/g)].map(m=>m[1]).sort();
  expect(fields).toEqual(Object.keys(routineStepActivityState(running('a'),D)!).sort());
 });
 test('the card uses the same words, sizes and rules as the design',()=>{
  for(const text of ['"일시정지 · " + (next ?? "마지막 단계")','"시간 지남 · 마쳤으면 앱에서"','next ?? "마지막 단계 · 다음 없음"','"sunrise.fill"','"moon.fill"','.font(.system(size: 30, weight: .bold, design: .rounded))','.minimumScaleFactor(0.7)','.frame(maxWidth: 110, alignment: .trailing)','Text("+") + Text(state.endsAt, style: .timer)','.foregroundStyle(.secondary)','URL(string: "calendarapp://routine?slot=\\(slot)")'])expect(widgetSwift).toContain(text);
  expect(widgetSwift).not.toContain('Button(');
 });
 test('the module cuts long names, counts past the time, starts no push, and is in the bundle',()=>{
  expect(moduleSwift).toContain('step: String(input.step.prefix(30))');
  expect(moduleSwift).toContain('staleDate: input.running ? state.endsAt : nil');
  expect(moduleSwift).toContain('RoutineStepActivityAttributes(slot: input.slot), content: content, pushType: nil');
  expect(moduleSwift).toContain('AsyncFunction("syncRoutineStep")');
  expect(read('targets/widget/index.swift')).toMatch(/^\s+RoutineStepActivityWidget\(\)$/m);
  expect(read('src/navigation/RootNavigator.tsx')).toContain('<RoutineStepActivityGate/>');
 });
});
