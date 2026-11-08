// BL-34 (lead's decision #41): the Lock Screen countdown card. Swift cannot compile on Windows, so besides the JS this
// checks that the two Swift copies of FocusActivityAttributes stay identical, that the JSON the app sends has exactly the
// fields Swift decodes, and mirrors the module's start / update / end decision.
import fs from 'fs';
import path from 'path';
import type {BookTimer} from '../lib/bookStudy';
import {focusActivityPayload,focusActivityState,syncFocusActivity,type FocusActivity} from '../lib/focusActivity';

const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8');
const moduleSwift=read('modules/routine-live-activity/ios/RoutineLiveActivityModule.swift');
const widgetSwift=read('targets/widget/FocusActivityWidget.swift');
const at=1_700_000_000_000;
const timer=(over:Partial<BookTimer>={}):BookTimer=>({id:'t',subject:'수능',startedAt:new Date(at).toISOString(),phase:'focus',endsAt:at+25*60000,remaining:1500,running:true,targetSeconds:1500,...over});

describe('what the card shows',()=>{
 test('focus: subject, end time, and the goal in minutes',()=>{
  expect(focusActivityState(timer())).toEqual({subject:'수능',phase:'focus',running:true,endsAt:at+25*60000,remaining:1500,targetMinutes:25});
 });
 test('rest: no goal; paused: the seconds left',()=>{
  expect(focusActivityState(timer({phase:'break',endsAt:at+60000,remaining:60,targetSeconds:1500}))).toMatchObject({phase:'break',targetMinutes:null});
  expect(focusActivityState(timer({running:false,remaining:754.4}))).toMatchObject({running:false,remaining:754});
 });
 test('no card: no timer, idle, choosing what comes next, no subject, broken end',()=>{
  for(const t of [undefined,timer({phase:'idle'}),timer({awaitingChoice:true}),timer({subject:'  '}),timer({endsAt:NaN})])expect(focusActivityState(t)).toBeNull();
 });
 test('long subjects are cut; odd numbers never go below zero',()=>{
  expect(focusActivityState(timer({subject:' '+'가'.repeat(60)+' '}))!.subject).toHaveLength(40);
  expect(focusActivityState(timer({remaining:-5}))!.remaining).toBe(0);
  expect(focusActivityState(timer({targetSeconds:0}))!.targetMinutes).toBeNull();
 });
 test('the same card gives the same text, so the gate does not call again for nothing',()=>{
  expect(focusActivityPayload(focusActivityState(timer()))).toBe(focusActivityPayload(focusActivityState(timer())));
  expect(focusActivityPayload(null)).toBeNull();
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
  const sample:FocusActivity=focusActivityState(timer())!;
  expect(fields).toEqual(Object.keys(sample).sort());
 });
 test('wrapped three ways, no push, ends with the card gone at once',()=>{
  expect(moduleSwift).toContain('#if canImport(ActivityKit)');
  expect(moduleSwift.match(/if #available\(iOS 16\.2, \*\)/g)!.length).toBe(2);
  expect(moduleSwift).toContain('@available(iOS 16.2, *)\nenum FocusActivityController');
  expect(read('modules/routine-live-activity/ios/RoutineLiveActivity.podspec')).toContain("s.weak_frameworks = 'ActivityKit'");
  expect(moduleSwift).toContain('pushType: nil');
  expect(moduleSwift).toContain('await activity.end(nil, dismissalPolicy: .immediate)');
  expect(moduleSwift).toContain('_ = try? Activity.request(');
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
 const focus=focusActivityState(timer())!;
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
