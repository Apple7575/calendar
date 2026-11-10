// S2-08: the Control Center "집중 시작" button opens calendarapp://focus. The app only picks a screen; starting focus stays in FocusStart.
import {emptyData} from '../lib/routineModel';
import {claimFocusPlan} from '../lib/focusRamp';
import {pauseBookTimer,startBookBreak,startBookTimer} from '../lib/bookStudy';
import {focusFlowStage,opensTimer} from '../lib/focusFlow';
import {holdAppLink} from '../lib/appLink';
import {takeScreenLink} from '../lib/screenLink';
import {FOCUS_LINK_MAX_AGE_MS,focusLinkMove,focusLinkTarget,holdFocusLink,isFocusLink,openPendingFocusLink,takeFocusLink} from '../lib/focusLink';

const at=new Date(2026,10,1,9).getTime(),subject='수능',LINK='calendarapp://focus';
const planned=()=>claimFocusPlan(emptyData(),'plan',subject,'기출 1번',at);
const studying=()=>startBookTimer(planned(),'t',subject,at,120,'output');
const resting=()=>startBookBreak(studying(),at+150000);
const choosing=()=>{const d=studying();return {...d,bookTimer:{...d.bookTimer!,phase:'idle' as const,running:false,awaitingChoice:true}}};
const stack=(...names:string[])=>({index:names.length-1,routes:names.map(name=>({name}))});
const nav=(over:{ready?:boolean;routes?:string[]}={})=>({isReady:jest.fn(()=>over.ready??true),getRootState:jest.fn(()=>stack(...(over.routes??['Main']))),navigate:jest.fn(),popTo:jest.fn()});
const ok=(data=emptyData())=>({signedIn:true,ready:true,data});

afterEach(()=>{takeFocusLink()});

describe('which links are ours',()=>{
 test.each(['calendarapp://focus','calendarapp://focus/','calendarapp://focus?from=control','CALENDARAPP://FOCUS'])('%s opens focus',url=>expect(isFocusLink(url)).toBe(true));
 test.each([null,undefined,'','calendarapp://','calendarapp://focusx','calendarapp://camera','https://example.com/focus','calendarapp://focus/../camera'])('%s is not',url=>expect(isFocusLink(url as any)).toBe(false));
});

describe('where the button lands: the same rule as BookStudyScreen (Felix review ①)',()=>{
 test('studying, running or paused, opens the big timer',()=>{
  expect(focusLinkTarget(studying(),LINK,at+60000)).toBe('FocusTimer');
  expect(focusLinkTarget(pauseBookTimer(studying(),at+60000),LINK,at+60000)).toBe('FocusTimer');
 });
 test('resting opens the big timer too',()=>expect(focusLinkTarget(resting(),LINK,at+160000)).toBe('FocusTimer'));
 test('choosing what comes next after a run opens the big timer',()=>expect(focusLinkTarget(choosing(),LINK,at+200000)).toBe('FocusTimer'));
 test('no plan or a planned idle study opens the study screen with FocusStart',()=>{
  expect(focusLinkTarget(emptyData(),LINK,at)).toBe('BookStudy');
  expect(focusLinkTarget(planned(),LINK,at)).toBe('BookStudy');
  expect(focusLinkTarget(undefined,LINK,at)).toBe('BookStudy');
 });
 test('always agrees with opensTimer(focusFlowStage)',()=>{
  for(const [d,now] of [[emptyData(),at],[planned(),at],[studying(),at+60000],[resting(),at+160000],[choosing(),at+200000]] as const)
   expect(focusLinkTarget(d,LINK,now)==='FocusTimer').toBe(opensTimer(focusFlowStage(d,false,now)));
 });
 test('any other link goes nowhere',()=>expect(focusLinkTarget(studying(),'calendarapp://camera',at)).toBeNull());
});

describe('never stacking a second copy (Felix review ②)',()=>{
 test('already on top: stay',()=>expect(focusLinkMove(stack('Main','FocusTimer'),'FocusTimer')).toBe('stay'));
 test('further down, under the photo screen: pop back to it',()=>expect(focusLinkMove(stack('Main','FocusTimer','HandwritingCamera'),'FocusTimer')).toBe('popTo'));
 test('not in the stack: push it',()=>{
  expect(focusLinkMove(stack('Main'),'FocusTimer')).toBe('navigate');
  expect(focusLinkMove(undefined,'BookStudy')).toBe('navigate');
 });
 test('the opener uses that move',()=>{
  const top=nav({routes:['Main','FocusTimer']}),under=nav({routes:['Main','FocusTimer','HandwritingCamera']}),none=nav();
  for(const n of [top,under,none]){holdFocusLink(LINK,at);expect(openPendingFocusLink(ok(studying()),n,at+60000)).toBe('opened')}
  expect(top.navigate).not.toHaveBeenCalled();expect(top.popTo).not.toHaveBeenCalled();
  expect(under.popTo).toHaveBeenCalledWith('FocusTimer');expect(under.navigate).not.toHaveBeenCalled();
  expect(none.navigate).toHaveBeenCalledWith('FocusTimer');expect(none.popTo).not.toHaveBeenCalled();
 });
});

describe('decision #81: the desk tag opens what the focus button opens',()=>{
 const DESK='calendarapp://place?name=desk';
 test.each([DESK,'calendarapp://place/?from=nfc&name=DESK','calendarapp://place?name=desk#x'])('%s is ours',url=>expect(isFocusLink(url)).toBe(true));
 test.each(['calendarapp://place','calendarapp://place?name=bed','calendarapp://place?name=desk&name=bed','calendarapp://place/desk','calendarapp://placex?name=desk'])('%s is not',url=>expect(isFocusLink(url)).toBe(false));
 test('while studying: the big timer',()=>expect(focusLinkTarget(studying(),DESK,at+1000)).toBe('FocusTimer'));
 test('not studying: the study screen, where the start button is. Nothing starts by itself',()=>{
  const n=nav();holdFocusLink(DESK,at);
  expect(openPendingFocusLink(ok(),n,at+1000)).toBe('opened');
  expect(n.navigate.mock.calls).toEqual([['BookStudy']]);
 });
 test('the big timer on top is never covered, even when study has just ended',()=>{
  const n=nav({routes:['Main','FocusTimer']});holdFocusLink(DESK,at);
  expect(openPendingFocusLink(ok(emptyData()),n,at+1000)).toBe('opened');
  expect(n.navigate).not.toHaveBeenCalled();expect(n.popTo).not.toHaveBeenCalled();
 });
 test('the focus button itself keeps its old move',()=>expect(focusLinkMove(stack('Main','FocusTimer'),'BookStudy')).toBe('navigate'));
 test('older than 60 seconds it is dropped',()=>{
  const n=nav();holdFocusLink(DESK,at);
  expect(openPendingFocusLink(ok(studying()),n,at+FOCUS_LINK_MAX_AGE_MS+1)).toBe('none');
  expect(n.navigate).not.toHaveBeenCalled();
 });
 test('it goes through the same one-at-a-time hold as every app link',()=>{
  expect(holdAppLink(DESK)).toBe(true);expect(takeScreenLink()).toBeNull();expect(takeFocusLink()).toBe(DESK);
 });
});

describe('a link that arrives before the app is ready waits once',()=>{
 test('only our link is held',()=>{
  expect(holdFocusLink('calendarapp://camera',at)).toBe(false);
  expect(openPendingFocusLink(ok(),nav(),at)).toBe('none');
  expect(holdFocusLink(LINK,at)).toBe(true);
 });
 test('cold start: waits through loading, sign-in and the navigator, then opens once',()=>{
  holdFocusLink(LINK,at);
  const n=nav();
  expect(openPendingFocusLink({signedIn:true,ready:false,data:emptyData()},n,at+1000)).toBe('waiting');
  expect(openPendingFocusLink({signedIn:false,ready:true,data:emptyData()},n,at+2000)).toBe('waiting');
  expect(openPendingFocusLink(ok(),nav({ready:false}),at+3000)).toBe('waiting');
  expect(n.navigate).not.toHaveBeenCalled();
  expect(openPendingFocusLink(ok(studying()),n,at+60000)).toBe('opened');
  expect(n.navigate).toHaveBeenCalledWith('FocusTimer');
  expect(openPendingFocusLink(ok(studying()),n,at+60000)).toBe('none');
  expect(n.navigate).toHaveBeenCalledTimes(1);
 });
 test('the screen is chosen from the data at the moment it opens, not when the link came',()=>{
  holdFocusLink(LINK,at);
  const n=nav();
  openPendingFocusLink(ok(planned()),n,at+1000);
  expect(n.navigate).toHaveBeenCalledWith('BookStudy');
 });
 test('a link held longer than 60 s is dropped (Felix review ③)',()=>{
  holdFocusLink(LINK,at);
  const n=nav();
  expect(openPendingFocusLink({signedIn:false,ready:true,data:emptyData()},n,at+FOCUS_LINK_MAX_AGE_MS)).toBe('waiting');
  expect(openPendingFocusLink(ok(),n,at+FOCUS_LINK_MAX_AGE_MS+1)).toBe('none');
  expect(openPendingFocusLink(ok(),n,at+FOCUS_LINK_MAX_AGE_MS+2)).toBe('none');
  expect(n.navigate).not.toHaveBeenCalled();
 });
 test('a new press restarts the 60 s',()=>{
  holdFocusLink(LINK,at);
  holdFocusLink(LINK,at+50000);
  expect(openPendingFocusLink(ok(),nav(),at+100000)).toBe('opened');
 });
 test('a navigation error drops the link instead of retrying forever',()=>{
  holdFocusLink(LINK,at);
  const n={...nav(),navigate:jest.fn(()=>{throw new Error('no route')})};
  expect(openPendingFocusLink(ok(),n,at)).toBe('none');
  expect(openPendingFocusLink(ok(),n,at)).toBe('none');
  expect(n.navigate).toHaveBeenCalledTimes(1);
 });
});
