// BL-27: calendarapp://diary · today · routine. 화면만 고르고 옮긴다. NFC 태그·단축어가 연다(BL-28).
import {routineSlotAt,ROUTINE_TIMES} from '../lib/routineTimes';
import {holdScreenLink,openPendingScreenLink,parseScreenLink,SCREEN_LINK_MAX_AGE_MS,screenLinkMove,screenLinkTarget,takeScreenLink} from '../lib/screenLink';

const at=(h:number,m=0)=>new Date(2026,10,14,h,m).getTime();
const stack=(...names:string[])=>({index:names.length-1,routes:names.map(name=>({name}))});
const nav=(over:{ready?:boolean;routes?:string[];state?:{index:number;routes:{name:string;params?:object}[]}}={})=>({isReady:jest.fn(()=>over.ready??true),getRootState:jest.fn(()=>over.state??stack(...(over.routes??['Main']))),navigate:jest.fn(),popTo:jest.fn(),push:jest.fn()});
const withParams=(...routes:[string,object?][])=>({index:routes.length-1,routes:routes.map(([name,params])=>({name,params}))});
const ok={signedIn:true,ready:true};

afterEach(()=>{takeScreenLink()});

describe('which links are ours',()=>{
 test.each([
  ['calendarapp://diary',{kind:'diary'}],
  ['calendarapp://diary/',{kind:'diary'}],
  ['CALENDARAPP://TODAY',{kind:'today'}],
  ['calendarapp://goal',{kind:'goal'}],
  ['calendarapp://goal?id=x&reward=50',{kind:'goal'}],
  ['calendarapp://today?from=nfc-door',{kind:'today'}],
  ['calendarapp://routine',{kind:'routine'}],
  ['calendarapp://routine?from=nfc',{kind:'routine'}],
  ['calendarapp://routine?slot=morning',{kind:'routine',slot:'morning'}],
  ['calendarapp://routine/?from=nfc&slot=EVENING',{kind:'routine',slot:'evening'}],
  [' calendarapp://diary#x ',{kind:'diary'}],
 ])('%s',(url,link)=>expect(parseScreenLink(url)).toEqual(link));
 test.each([null,undefined,'','calendarapp://','calendarapp://focus','calendarapp://camera','calendarapp://diaryx','calendarapp://diary/2026-01-01',
  'calendarapp://routine/morning','calendarapp://routine?slot=noon','calendarapp://routine?slot=morning&slot=evening','calendarapp://today/../camera','https://example.com/diary'])
 ('%s is not',url=>expect(parseScreenLink(url as any)).toBeNull());
});

describe('one time rule for morning and evening (decisions #12, #13; same as the now card)',()=>{
 test('the times',()=>expect(ROUTINE_TIMES).toEqual({dayStart:4,morningUntil:12,eveningFrom:21}));
 test.each([[4,'morning'],[11,'morning'],[12,null],[15,null],[20,null],[21,'evening'],[23,'evening'],[0,'evening'],[3,'evening']] as const)
 ('%i:00 → %s',(h,slot)=>expect(routineSlotAt(at(h))).toBe(slot));
 test('11:59 is still morning, 20:59 is not evening yet',()=>{
  expect(routineSlotAt(at(11,59))).toBe('morning');
  expect(routineSlotAt(at(20,59))).toBeNull();
 });
});

describe('where each link lands',()=>{
 test('diary: today by the 04:00 day, so 01:00 still writes yesterday',()=>{
  expect(screenLinkTarget({kind:'diary'},at(22))).toEqual({name:'DiaryEdit',params:{date:'2026-11-14'}});
  expect(screenLinkTarget({kind:'diary'},at(1))).toEqual({name:'DiaryEdit',params:{date:'2026-11-13'}});
 });
 test('goal: the goal tab',()=>expect(screenLinkTarget({kind:'goal'},at(15))).toEqual({name:'Main',params:{screen:'GoalTab'}}));
 test('today: the Today tab',()=>expect(screenLinkTarget({kind:'today'},at(15))).toEqual({name:'Main',params:{screen:'Today'}}));
 test('routine with a slot: that slot at any hour',()=>{
  expect(screenLinkTarget({kind:'routine',slot:'evening'},at(9))).toEqual({name:'GuidedRoutine',params:{slot:'evening'}});
  expect(screenLinkTarget({kind:'routine',slot:'morning'},at(22))).toEqual({name:'GuidedRoutine',params:{slot:'morning'}});
 });
 test('routine without a slot: morning, evening, or the Today tab in between',()=>{
  expect(screenLinkTarget({kind:'routine'},at(7))).toEqual({name:'GuidedRoutine',params:{slot:'morning'}});
  expect(screenLinkTarget({kind:'routine'},at(21,30))).toEqual({name:'GuidedRoutine',params:{slot:'evening'}});
  expect(screenLinkTarget({kind:'routine'},at(2))).toEqual({name:'GuidedRoutine',params:{slot:'evening'}});
  expect(screenLinkTarget({kind:'routine'},at(14))).toEqual({name:'Main',params:{screen:'Today'}});
 });
});

describe('never stacking a second copy, never replacing what is open',()=>{
 const diary={name:'DiaryEdit',params:{date:'2026-11-14'}} as const,today={name:'Main',params:{screen:'Today'}} as const;
 test('the same screen on top stays as it is (a diary being written is not swapped)',()=>{
  expect(screenLinkMove(stack('Main','DiaryEdit'),diary)).toBe('stay');
  expect(screenLinkMove(stack('Main','GuidedRoutine'),{name:'GuidedRoutine',params:{slot:'evening'}})).toBe('stay');
 });
 test('Main on top only switches the tab',()=>expect(screenLinkMove(stack('Main'),today)).toBe('navigate'));
 test('further down, the same date: pop back to it (DiaryEditScreen asks first if there is unsaved text above)',()=>{
  expect(screenLinkMove(withParams(['Main'],['DiaryEdit',{date:'2026-11-14'}],['PhotoViewer']),diary)).toBe('popTo');
  expect(screenLinkMove(stack('Main','RoutineWorkout'),today)).toBe('popTo');
 });
 test('the same name on top with another date or slot also stays (Felix review ①)',()=>{
  const at2=(name:string,params:object)=>({index:1,routes:[{name:'Main'},{name,params}]});
  expect(screenLinkMove(at2('GuidedRoutine',{slot:'morning'}),{name:'GuidedRoutine',params:{slot:'evening'}})).toBe('stay');
  expect(screenLinkMove(at2('DiaryEdit',{date:'2026-11-01'}),diary)).toBe('stay');
 });
 test('further down with another date or slot: push a new one, never rewrite its params (Felix ①, Sophie)',()=>{
  const under=(name:string,params:object)=>({index:2,routes:[{name:'Main'},{name,params},{name:'RoutineWorkout'}]});
  expect(screenLinkMove(under('GuidedRoutine',{slot:'morning'}),{name:'GuidedRoutine',params:{slot:'evening'}})).toBe('push');
  expect(screenLinkMove(under('GuidedRoutine',{slot:'evening'}),{name:'GuidedRoutine',params:{slot:'evening'}})).toBe('popTo');
  expect(screenLinkMove(under('DiaryEdit',{date:'2026-11-13'}),diary)).toBe('push');
  expect(screenLinkMove(under('DiaryEdit',{date:'2026-11-14'}),diary)).toBe('popTo');
 });
 test('the big timer on top: every screen link stays (decision #33, Paul 11/8)',()=>{
  for(const target of [diary,today,{name:'GuidedRoutine',params:{slot:'evening'}} as const])
   expect(screenLinkMove(stack('Main','BookStudy','FocusTimer'),target)).toBe('stay');
 });
 test('not in the stack: open it',()=>{
  expect(screenLinkMove(stack('Main','RoutineWorkout'),diary)).toBe('navigate');
  expect(screenLinkMove(undefined,diary)).toBe('navigate');
 });
 test('the opener uses that move with the params',()=>{
  const top=nav({routes:['Main','DiaryEdit']}),none=nav({routes:['Main','RoutineWorkout']});
  const under=nav({state:withParams(['Main'],['DiaryEdit',{date:'2026-11-14'}],['PhotoViewer'])});
  const yesterday=nav({state:withParams(['Main'],['DiaryEdit',{date:'2026-11-13'}],['PhotoViewer'])});
  for(const n of [top,under,yesterday,none]){holdScreenLink('calendarapp://diary',at(22));expect(openPendingScreenLink(ok,n,at(22))).toBe('opened')}
  const moves=(n:ReturnType<typeof nav>)=>[n.navigate.mock.calls,n.popTo.mock.calls,n.push.mock.calls];
  const d=['DiaryEdit',{date:'2026-11-14'}];
  expect(moves(top)).toEqual([[],[],[]]);
  expect(moves(under)).toEqual([[],[d],[]]);
  expect(moves(yesterday)).toEqual([[],[],[d]]);
  expect(moves(none)).toEqual([[d],[],[]]);
 });
});

describe('a link that arrives before the app is ready waits once',()=>{
 test('only our links are held',()=>{
  expect(holdScreenLink('calendarapp://focus',at(9))).toBe(false);
  expect(holdScreenLink('calendarapp://camera',at(9))).toBe(false);
  expect(openPendingScreenLink(ok,nav(),at(9))).toBe('none');
  expect(holdScreenLink('calendarapp://today',at(9))).toBe(true);
 });
 test('cold start: waits through loading, sign-in and the navigator, then opens once',()=>{
  holdScreenLink('calendarapp://routine?slot=morning',at(7));
  const n=nav();
  expect(openPendingScreenLink({signedIn:true,ready:false},n,at(7))).toBe('waiting');
  expect(openPendingScreenLink({signedIn:false,ready:true},n,at(7))).toBe('waiting');
  expect(openPendingScreenLink(ok,nav({ready:false}),at(7))).toBe('waiting');
  expect(openPendingScreenLink(ok,n,at(7)+30000)).toBe('opened');
  expect(n.navigate).toHaveBeenCalledWith('GuidedRoutine',{slot:'morning'});
  expect(openPendingScreenLink(ok,n,at(7)+30000)).toBe('none');
  expect(n.navigate).toHaveBeenCalledTimes(1);
 });
 test('the hour is read when it opens, not when the link came',()=>{
  holdScreenLink('calendarapp://routine',at(11,59,));
  const n=nav();
  openPendingScreenLink(ok,n,at(12));
  expect(n.navigate).toHaveBeenCalledWith('Main',{screen:'Today'});
 });
 test('a link held longer than 60 s is dropped',()=>{
  holdScreenLink('calendarapp://diary',at(22));
  const n=nav();
  expect(openPendingScreenLink({signedIn:false,ready:true},n,at(22)+SCREEN_LINK_MAX_AGE_MS)).toBe('waiting');
  expect(openPendingScreenLink(ok,n,at(22)+SCREEN_LINK_MAX_AGE_MS+1)).toBe('none');
  expect(n.navigate).not.toHaveBeenCalled();
 });
 test('the newest link replaces an older one',()=>{
  holdScreenLink('calendarapp://diary',at(22));
  holdScreenLink('calendarapp://today',at(22)+1000);
  const n=nav({routes:['Main','RoutineWorkout']});
  openPendingScreenLink(ok,n,at(22)+2000);
  expect(n.popTo).toHaveBeenCalledWith('Main',{screen:'Today'});
  expect(n.navigate).not.toHaveBeenCalled();
 });
 test('a navigation error drops the link instead of retrying forever',()=>{
  holdScreenLink('calendarapp://diary',at(22));
  const n={...nav({routes:['Main','RoutineWorkout']}),navigate:jest.fn(()=>{throw new Error('no route')})};
  expect(openPendingScreenLink(ok,n,at(22))).toBe('none');
  expect(openPendingScreenLink(ok,n,at(22))).toBe('none');
  expect(n.navigate).toHaveBeenCalledTimes(1);
 });
});

describe('BL-119: one tag place, one routine',()=>{
 test.each([['calendarapp://place?name=desk','desk'],['calendarapp://place/?from=nfc&name=BED','bed'],['calendarapp://place?name=door#x','door']] as const)
 ('%s',(url,place)=>expect(parseScreenLink(url)).toEqual({kind:'place',place}));
 test.each(['calendarapp://place','calendarapp://place?name=kitchen','calendarapp://place?name=bed&name=door','calendarapp://place/bed','calendarapp://placex?name=bed'])
 ('%s is not',url=>expect(parseScreenLink(url)).toBeNull());
 test('bed: the evening routine at any hour',()=>{
  expect(screenLinkTarget({kind:'place',place:'bed'},at(9))).toEqual({name:'GuidedRoutine',params:{slot:'evening'}});
  expect(screenLinkTarget({kind:'place',place:'bed'},at(22))).toEqual({name:'GuidedRoutine',params:{slot:'evening'}});
 });
 test('door: the same as routine without a slot',()=>{
  for(const h of [2,7,14,22])expect(screenLinkTarget({kind:'place',place:'door'},at(h))).toEqual(screenLinkTarget({kind:'routine'},at(h)));
 });
 test('desk: the Today tab',()=>expect(screenLinkTarget({kind:'place',place:'desk'},at(9))).toEqual({name:'Main',params:{screen:'Today'}}));
 test('extra values on the link change nothing',()=>{
  holdScreenLink('calendarapp://place?name=bed&reward=50&slot=morning',at(8));
  const n=nav();
  expect(openPendingScreenLink(ok,n,at(8))).toBe('opened');
  expect(n.navigate.mock.calls).toEqual([['GuidedRoutine',{slot:'evening'}]]);
 });
});
