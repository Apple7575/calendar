// BL-65 (#16, lead's pick 11/8): the values the app hands the Lock Screen goal widget (Ian draws it in Swift).
// The same goal as the emergency unlock card (furthest behind this week), so the two never disagree.
import {emptyData,type RoutineData} from '../lib/routineModel';
import {GOAL_WIDGET_TITLE_MAX,GOAL_WIDGET_WHY_MAX,goalWidgetPayload} from '../lib/goalWidget';
import type {Goal} from '../lib/routineGoals';

jest.mock('../lib/supabase',()=>({supabase:{}}));
const TODAY='2026-11-07'; // a Saturday; the week starts on Monday 11-02
const goal=(id:string,over:Partial<Goal>={}):Goal=>({id,title:id+' 목표',weeklyTargetDays:5,createdAt:'2026-11-01T00:00:00.000Z',updatedAt:'2026-11-01T00:00:00.000Z',links:{subjects:[],deckIds:[]},...over});
const session=(subject:string,day:string)=>({id:subject+day,subject,startedAt:day+'T01:00:00.000Z',completedAt:day+'T01:30:00.000Z',seconds:1800,note:'한 것',next:''});
const withGoals=(goals:Goal[],extra:Partial<RoutineData>={})=>({...emptyData(),goals,...extra}) as RoutineData;

test('no active goal: the widget gets an empty goal and the day',()=>{
 expect(goalWidgetPayload(emptyData(),TODAY)).toEqual({v:1,day:TODAY,weekStart:'2026-11-02',goal:null});
});
test('title, why, due date, this week and how many other goals',()=>{
 const data=withGoals([goal('a',{title:'전기기사 합격',why:'합격해서 이직하려고',dueDate:'2026-11-27',links:{subjects:['수학'],deckIds:[]}}),goal('b')],{bookSessions:[session('수학','2026-11-03')]} as Partial<RoutineData>);
 expect(goalWidgetPayload(data,TODAY)).toEqual({v:1,day:TODAY,weekStart:'2026-11-02',goal:{
  title:'전기기사 합격',why:'합격해서 이직하려고',dueDate:'2026-11-27',week:{count:1,target:5},others:1}});
});
test('the same goal as the emergency card: furthest behind this week first',()=>{
 const goals=[goal('ahead',{weeklyTargetDays:2,links:{subjects:['영어'],deckIds:[]}}),goal('behind',{weeklyTargetDays:5,links:{subjects:['수학'],deckIds:[]}})];
 const data=withGoals(goals,{bookSessions:[session('영어','2026-11-03'),session('수학','2026-11-04')]} as Partial<RoutineData>);
 expect(goalWidgetPayload(data,TODAY).goal?.title).toBe('behind 목표');
});
test('no linked study, no date, no why: those stay null rather than guessed',()=>{
 const g=goalWidgetPayload(withGoals([goal('a')]),TODAY).goal!;
 expect(g.why).toBeNull();expect(g.dueDate).toBeNull();expect(g.week).toBeNull();expect(g.others).toBe(0);
});
test('long words are cut for the Lock Screen, counting emoji as one, with an ellipsis',()=>{
 const g=goalWidgetPayload(withGoals([goal('a',{title:'가'.repeat(40),why:'📚'.repeat(50)})]),TODAY).goal!;
 expect([...g.title]).toHaveLength(GOAL_WIDGET_TITLE_MAX);expect(g.title.endsWith('…')).toBe(true);
 expect([...g.why!]).toHaveLength(GOAL_WIDGET_WHY_MAX);expect(g.why!.endsWith('…')).toBe(true);
 expect(goalWidgetPayload(withGoals([goal('a',{why:'줄\n바꿈'})]),TODAY).goal!.why).toBe('줄 바꿈');
});
test('a finished goal is not shown',()=>{
 expect(goalWidgetPayload(withGoals([goal('a',{completedAt:'2026-11-05T00:00:00.000Z'})]),TODAY).goal).toBeNull();
});
