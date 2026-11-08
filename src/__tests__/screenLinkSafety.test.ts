// BL-27 security (focusLinkSafety와 같은 원칙): calendarapp://는 어느 앱·웹페이지나 열 수 있다.
// 화면 링크는 화면만 옮긴다. 기록·보상·잠금·저장을 하지 않고, 링크에 붙은 값으로 화면 내용을 정하지 않는다.
import fs from 'fs';
import path from 'path';
import {holdScreenLink,openPendingScreenLink,takeScreenLink} from '../lib/screenLink';

const read=(file:string)=>fs.readFileSync(path.join(__dirname,'..','..',file),'utf8');
const imports=(src:string)=>[...src.matchAll(/^import\s[^;]*?from\s+['"]([^'"]+)['"]/gm)].map(m=>m[1]).sort();
const FORBIDDEN=['update','reward','unlock','startBookTimer','startOutputStudy','screenTime','setFocusWindow','AsyncStorage','supabase','fetch('];

afterEach(()=>{takeScreenLink()});

test('the link helper only reads the 04:00 day and the routine hours',()=>{
 const src=read('src/lib/screenLink.ts');
 expect(imports(src)).toEqual(['./routineModel','./routineTimes']);
 expect(src).toMatch(/^import \{routineDay\} from '\.\/routineModel';/m);
 expect(imports(read('src/lib/routineTimes.ts'))).toEqual([]);
 for(const word of FORBIDDEN)expect(src).not.toContain(word);
});

test('the opener reads ready only, and can only navigate',()=>{
 const src=read('src/features/routine/ScreenLinkOpener.tsx');
 expect(imports(src)).toEqual(['../../lib/screenLink','./RoutineProvider','@react-navigation/native','react']);
 expect(src).toContain('const {ready}=useRoutine();');
 for(const word of FORBIDDEN)expect(src).not.toContain(word);
});

test('whatever rides along on the link, only the date of today and the slot are passed',()=>{
 for(const url of ['calendarapp://diary?date=2020-01-01&text=hi&reward=50','calendarapp://diary#date=2020-01-01'])
 {
  holdScreenLink(url,new Date(2026,10,14,22).getTime());
  const nav={isReady:()=>true,getRootState:()=>({index:0,routes:[{name:'Main'}]}),navigate:jest.fn(),popTo:jest.fn(),push:jest.fn()};
  expect(openPendingScreenLink({signedIn:true,ready:true},nav,new Date(2026,10,14,22).getTime())).toBe('opened');
  expect(nav.navigate.mock.calls).toEqual([['DiaryEdit',{date:'2026-11-14'}]]);
 }
 holdScreenLink('calendarapp://routine?slot=morning&done=1&minutes=999',new Date(2026,10,14,7).getTime());
 const nav={isReady:()=>true,getRootState:()=>({index:0,routes:[{name:'Main'}]}),navigate:jest.fn(),popTo:jest.fn(),push:jest.fn()};
 openPendingScreenLink({signedIn:true,ready:true},nav,new Date(2026,10,14,7).getTime());
 expect(nav.navigate.mock.calls).toEqual([['GuidedRoutine',{slot:'morning'}]]);
});

test('the screens the links open still start nothing by themselves',()=>{
 // GuidedRoutine은 "시작"을 눌러야 진행된다(started). DiaryEdit은 저장 버튼으로만 저장하고, 나갈 때 묻는다(beforeRemove).
 expect(read('src/features/routine/GuidedRoutineScreen.tsx')).toMatch(/started/);
 expect(read('src/screens/DiaryEditScreen.tsx')).toContain('addListener("beforeRemove"');
});
