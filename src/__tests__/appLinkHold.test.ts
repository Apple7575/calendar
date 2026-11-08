// BL-27: App.tsx는 집중 링크와 화면 링크 중 마지막에 온 하나만 남긴다(둘 다 열리지 않게).
import {holdAppLink} from '../lib/appLink';
import {takeFocusLink} from '../lib/focusLink';
import {takeScreenLink} from '../lib/screenLink';

afterEach(()=>{takeFocusLink();takeScreenLink()});

test('a screen link after the focus link drops the focus link',()=>{
 expect(holdAppLink('calendarapp://focus')).toBe(true);expect(holdAppLink('calendarapp://diary')).toBe(true);
 expect(takeFocusLink()).toBeNull();expect(takeScreenLink()).toEqual({kind:'diary'});
});
test('the focus link after a screen link drops the screen link',()=>{
 holdAppLink('calendarapp://today');holdAppLink('calendarapp://focus');
 expect(takeScreenLink()).toBeNull();expect(takeFocusLink()).toBe('calendarapp://focus');
});
test('a link that is not ours drops nothing',()=>{
 holdAppLink('calendarapp://today');
 expect(holdAppLink('calendarapp://camera')).toBe(false);expect(holdAppLink(null)).toBe(false);
 expect(takeScreenLink()).toEqual({kind:'today'});
});
