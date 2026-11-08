// BL-65: the Lock Screen goal widget's rules. Swift cannot be compiled here, so the TS mirror pins the behaviour and the
// last block checks the Swift source says the same things.
import fs from 'fs';
import path from 'path';
import type {GoalWidgetPayload} from '../lib/goalWidget';
import {goalDueLabel,goalWeekLabel,goalWidgetForLockScreen,goalWidgetView} from '../lib/goalWidgetView';
import {routineDay} from '../lib/routineModel';

const read=(f:string)=>fs.readFileSync(path.join(__dirname,'../..',f),'utf8').replace(/\r\n/g,'\n');
const payload=(goal:Partial<NonNullable<GoalWidgetPayload['goal']>>={}):GoalWidgetPayload=>({v:1,day:'2026-11-07',weekStart:'2026-11-02',goal:{title:'전기기사 합격',why:'합격해서 이직하려고',dueDate:'2026-11-27',week:{count:1,target:5},others:1,...goal}});

describe('the 04:00 day',()=>{
 test('03:59 is still yesterday and 04:00 is the new day, so D-n changes at 04:00',()=>{
  const before=routineDay(new Date(2026,10,10,3,59)),after=routineDay(new Date(2026,10,10,4,0));
  expect(before).toBe('2026-11-09');
  expect(after).toBe('2026-11-10');
  expect(goalDueLabel('2026-11-12',before)).toBe('D-3');
  expect(goalDueLabel('2026-11-12',after)).toBe('D-2');
 });
 test('Monday 03:59 still counts as last week, Monday 04:00 is the new week',()=>{
  expect(goalWeekLabel({count:3,target:5},'2026-11-02',routineDay(new Date(2026,10,9,3,59)))).toBe('이번 주 3/5일');
  expect(goalWeekLabel({count:3,target:5},'2026-11-02',routineDay(new Date(2026,10,9,4,0)))).toBe('이번 주 0/5일');
 });
});

describe('days left',()=>{
 test('future, the day itself, past',()=>{
  expect(goalDueLabel('2026-11-08','2026-11-07')).toBe('D-1');
  expect(goalDueLabel('2026-11-07','2026-11-07')).toBe('오늘까지');
  expect(goalDueLabel('2026-11-06','2026-11-07')).toBe('날짜 지남');
 });
 test('across a month and a year',()=>{
  expect(goalDueLabel('2027-01-02','2026-12-30')).toBe('D-3');
 });
 test('no date or a broken date draws no line',()=>{
  expect(goalDueLabel(null,'2026-11-07')).toBeNull();
  expect(goalDueLabel('언젠가','2026-11-07')).toBeNull();
 });
});

describe('this week',()=>{
 test('Sunday is the same week as its Monday, the next Monday is not',()=>{
  expect(goalWeekLabel({count:2,target:5},'2026-11-02','2026-11-08')).toBe('이번 주 2/5일');
  expect(goalWeekLabel({count:2,target:5},'2026-11-02','2026-11-09')).toBe('이번 주 0/5일');
 });
 test('no linked study is not counted',()=>{
  expect(goalWeekLabel(null,'2026-11-02','2026-11-08')).toBeNull();
 });
});

describe('what is drawn',()=>{
 test('the spec sample',()=>{
  expect(goalWidgetView(payload(),'2026-11-09')).toEqual({state:'goal',title:'전기기사 합격',detail:'D-18 · 이번 주 0/5일',why:'합격해서 이직하려고',inline:'전기기사 합격 · D-18'});
 });
 test('without a date the inline line uses the week, and without both only the name',()=>{
  expect(goalWidgetView(payload({dueDate:null}),'2026-11-07')).toMatchObject({detail:'이번 주 1/5일',inline:'전기기사 합격 · 이번 주 1/5일'});
  expect(goalWidgetView(payload({dueDate:null,week:null}),'2026-11-07')).toMatchObject({detail:null,inline:'전기기사 합격'});
 });
 test('a long name is cut to 10 only on the inline line, only when a label follows, and an emoji is one letter',()=>{
  const long='가'.repeat(11),ten='가'.repeat(10);
  expect(goalWidgetView(payload({title:long}),'2026-11-09')).toMatchObject({title:long,inline:'가'.repeat(9)+'… · D-18'});
  expect(goalWidgetView(payload({title:ten}),'2026-11-09').inline).toBe(ten+' · D-18');
  expect(goalWidgetView(payload({title:long,dueDate:null}),'2026-11-07').inline).toBe('가'.repeat(9)+'… · 이번 주 1/5일');
  expect(goalWidgetView(payload({title:long,dueDate:null,week:null}),'2026-11-07').inline).toBe(long);
  expect(goalWidgetView(payload({title:'😀'.repeat(11)}),'2026-11-09').inline).toBe('😀'.repeat(9)+'… · D-18');
 });
 test('no goal asks to set one; nothing saved or an unknown shape asks to open the app',()=>{
  expect(goalWidgetView({v:1,day:'2026-11-07',weekStart:'2026-11-02',goal:null},'2026-11-07')).toMatchObject({state:'empty',title:'목표를 정해 볼까요?'});
  expect(goalWidgetView(null,'2026-11-07')).toMatchObject({state:'openApp',title:'앱을 열어 주세요'});
  expect(goalWidgetView({v:2},'2026-11-07')).toMatchObject({state:'openApp',inline:'앱을 열어 주세요'});
 });
});

describe('the BL-45 switch',()=>{
 test('on: the reason is not written, the name and days are',()=>{
  const hidden=goalWidgetForLockScreen(payload(),true);
  expect(hidden.goal).toMatchObject({title:'전기기사 합격',why:null,dueDate:'2026-11-27'});
  expect(JSON.stringify(hidden)).not.toContain('이직');
 });
 test('off: unchanged, and no goal stays no goal',()=>{
  expect(goalWidgetForLockScreen(payload(),false).goal?.why).toBe('합격해서 이직하려고');
  expect(goalWidgetForLockScreen({v:1,day:'d',weekStart:'w',goal:null},true).goal).toBeNull();
 });
});

describe('the writer and the Swift source agree',()=>{
 const swift=read('targets/widget/GoalWidget.swift');
 test('same key, same kind, the widget is in the bundle',()=>{
  const writer=read('src/lib/goalWidgetStorage.ts');
  expect(writer).toContain('writeKey("goalWidget", payload, "GoalWidget")');
  expect(swift).toContain('private let goalDataKey = "goalWidget"');
  expect(swift).toContain('let kind: String = "GoalWidget"');
  expect(swift).toContain('.supportedFamilies([.accessoryRectangular, .accessoryInline])');
  expect(read('targets/widget/index.swift')).toMatch(/^\s+GoalWidget\(\)$/m);
 });
 test('the same words and date rules',()=>{
  for(const text of ['앱을 열어 주세요','목표를 정해 볼까요?','"오늘까지"','"날짜 지남"','"D-\\(left)"','"이번 주 \\(goalMondayNumber(now) == start ? week.count : 0)/\\(week.target)일"','calendar.component(.hour, from: date) < 4','matching: DateComponents(hour: 4, minute: 0, second: 0)','day - (((day + 3) % 7) + 7) % 7','title.count > 10 ? String(title.prefix(9)) + "…" : title','"\\(goalInlineName(goal.title)) · \\($0)"'])expect(swift).toContain(text);
 });
 test('the reason is hidden while locked and tapping only opens the goal tab',()=>{
  expect(swift).toMatch(/Text\(why\)[\s\S]{0,160}\.privacySensitive\(\)/);
  expect(swift).toContain('URL(string: "calendarapp://goal")');
 });
 test('the provider writes only after the switch is read, with the switch applied',()=>{
  const src=read('src/features/routine/RoutineProvider.tsx');
  expect(src).toContain('const [hideLockSubject,,hideLockSubjectLoaded]=useHideLockSubject();');
  expect(src).toContain('if(ready&&hideLockSubjectLoaded)writeGoalWidget(goalWidgetForLockScreen(goalWidgetPayload(data,dayKey),hideLockSubject));');
 });
});
