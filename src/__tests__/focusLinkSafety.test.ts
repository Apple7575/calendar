// S2-08 security (Sophie): calendarapp:// can be opened by any app or web page, so the focus link only moves between screens.
// It never starts focus, locks, pays rewards or saves. These tests fail if that ever changes.
import fs from 'fs';
import path from 'path';
import {holdFocusLink,openPendingFocusLink,takeFocusLink} from '../lib/focusLink';
import {emptyData} from '../lib/routineModel';

const read=(file:string)=>fs.readFileSync(path.join(__dirname,'..','..',file),'utf8');
const imports=(src:string)=>[...src.matchAll(/^import\s[^;]*?from\s+['"]([^'"]+)['"]/gm)].map(m=>m[1]).sort();

afterEach(()=>{takeFocusLink()});

test('the link helper only reads: a type and the two read-only focus flow rules',()=>{
 const src=read('src/lib/focusLink.ts');
 expect(imports(src)).toEqual(['./focusFlow','./routineModel']);
 expect(src).toMatch(/^import type \{RoutineData\} from '\.\/routineModel';/m);
 expect(src).toMatch(/^import \{focusFlowStage,opensTimer\} from '\.\/focusFlow';/m);
});

test('the opener reads data and ready only, and can only navigate',()=>{
 const src=read('src/features/routine/FocusLinkOpener.tsx');
 expect(imports(src)).toEqual(['../../lib/focusLink','./RoutineProvider','@react-navigation/native','react']);
 expect(src).toContain('const {data,ready}=useRoutine();');
 for(const word of ['update','reward','unlock','startBookTimer','startOutputStudy','screenTime','setFocusWindow','AsyncStorage'])expect(src).not.toContain(word);
});

test('App.tsx only holds the link (BL-27: the focus link or a screen link, src/lib/appLink.ts)',()=>{
 const src=read('App.tsx');
 expect(src).toContain('Linking.getInitialURL().then(holdAppLink)');
 expect(src).toContain('Linking.addEventListener("url", ({ url }) => holdAppLink(url))');
 expect(imports(read('src/lib/appLink.ts'))).toEqual(['./focusLink','./screenLink']);
 expect(src.match(/Linking\./g)).toHaveLength(2);
});

test('whatever rides along on the link, the screen opens with no params',()=>{
 for(const url of ['calendarapp://focus?start=1&minutes=999&reward=50','calendarapp://focus#unlock']){
  holdFocusLink(url);
  const nav={isReady:()=>true,getRootState:()=>({index:0,routes:[{name:'Main'}]}),navigate:jest.fn(),popTo:jest.fn()};
  expect(openPendingFocusLink({signedIn:true,ready:true,data:emptyData()},nav)).toBe('opened');
  expect(nav.navigate.mock.calls).toEqual([['BookStudy']]);
  expect(nav.popTo).not.toHaveBeenCalled();
 }
});
