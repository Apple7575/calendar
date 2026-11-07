// S2-08: the Control Center "집중 시작" button opens calendarapp://focus. The app only picks a screen; starting focus stays in FocusStart.
import {focusLinkTarget,holdFocusLink,isFocusLink,openPendingFocusLink,takeFocusLink} from '../lib/focusLink';

const timer=(phase:'focus'|'break'|'idle')=>({bookTimer:{id:'t',subject:'회로',startedAt:'',phase,endsAt:0,remaining:0,running:true}}) as any;
const nav=(ready=true)=>({isReady:jest.fn(()=>ready),navigate:jest.fn()});

afterEach(()=>{takeFocusLink()});

describe('which links are ours',()=>{
 test.each(['calendarapp://focus','calendarapp://focus/','calendarapp://focus?from=control','CALENDARAPP://FOCUS'])('%s opens focus',url=>expect(isFocusLink(url)).toBe(true));
 test.each([null,undefined,'','calendarapp://','calendarapp://focusx','calendarapp://camera','https://example.com/focus','calendarapp://focus/../camera'])('%s is not',url=>expect(isFocusLink(url as any)).toBe(false));
});

describe('where the button lands',()=>{
 test('during focus the big timer',()=>expect(focusLinkTarget(timer('focus'),'calendarapp://focus')).toBe('FocusTimer'));
 test('resting, idle or no timer the study screen with FocusStart',()=>{
  expect(focusLinkTarget(timer('break'),'calendarapp://focus')).toBe('BookStudy');
  expect(focusLinkTarget(timer('idle'),'calendarapp://focus')).toBe('BookStudy');
  expect(focusLinkTarget({} as any,'calendarapp://focus')).toBe('BookStudy');
  expect(focusLinkTarget(undefined,'calendarapp://focus')).toBe('BookStudy');
 });
 test('any other link goes nowhere',()=>expect(focusLinkTarget(timer('focus'),'calendarapp://camera')).toBeNull());
});

describe('a link that arrives before the app is ready waits once',()=>{
 test('only our link is held',()=>{
  expect(holdFocusLink('calendarapp://camera')).toBe(false);
  expect(openPendingFocusLink({signedIn:true,ready:true,data:timer('idle')},nav())).toBe('none');
  expect(holdFocusLink('calendarapp://focus')).toBe(true);
 });
 test('cold start: waits through loading and sign-in, then opens once',()=>{
  holdFocusLink('calendarapp://focus');
  const n=nav();
  expect(openPendingFocusLink({signedIn:true,ready:false,data:timer('idle')},n)).toBe('waiting');
  expect(openPendingFocusLink({signedIn:false,ready:true,data:timer('idle')},n)).toBe('waiting');
  expect(openPendingFocusLink({signedIn:true,ready:true,data:timer('idle')},nav(false))).toBe('waiting');
  expect(n.navigate).not.toHaveBeenCalled();
  expect(openPendingFocusLink({signedIn:true,ready:true,data:timer('focus')},n)).toBe('opened');
  expect(n.navigate).toHaveBeenCalledWith('FocusTimer');
  expect(openPendingFocusLink({signedIn:true,ready:true,data:timer('focus')},n)).toBe('none');
  expect(n.navigate).toHaveBeenCalledTimes(1);
 });
 test('the screen is chosen from the data at the moment it opens, not when the link came',()=>{
  holdFocusLink('calendarapp://focus');
  const n=nav();
  openPendingFocusLink({signedIn:true,ready:true,data:timer('break')},n);
  expect(n.navigate).toHaveBeenCalledWith('BookStudy');
 });
 test('a navigation error drops the link instead of retrying forever',()=>{
  holdFocusLink('calendarapp://focus');
  const n={isReady:()=>true,navigate:jest.fn(()=>{throw new Error('no route')})};
  expect(openPendingFocusLink({signedIn:true,ready:true,data:timer('idle')},n)).toBe('none');
  expect(openPendingFocusLink({signedIn:true,ready:true,data:timer('idle')},n)).toBe('none');
  expect(n.navigate).toHaveBeenCalledTimes(1);
 });
});
