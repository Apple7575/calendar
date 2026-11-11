import React from 'react';
import {EntryWelcomeBanner,welcomeName} from '../navigation/EntryWelcomeBanner';
import {beginTabMeasurement,finishTabMeasurement,pendingTabMeasurement} from '../lib/tabPerformance';
const renderer=require('react-test-renderer');
const mockSession={user:{user_metadata:{display_name:'대표님'}}};
jest.mock('../hooks/useSession',()=>({useSession:()=>({session:mockSession,loading:false})}));
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{card:'#fff',text:'#222'}})}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0})}));
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true});
beforeEach(()=>jest.useFakeTimers());afterEach(()=>jest.useRealTimers());

test('one entry greeting disappears after one second and a tab rerender cannot replay it',()=>{
 let tree:any;renderer.act(()=>{tree=renderer.create(React.createElement(EntryWelcomeBanner))});
 const banner=()=>tree.root.findAll((n:any)=>n.props.testID==='entry-welcome-banner');
 expect(banner().length).toBeGreaterThan(0);expect(banner()[0].props.pointerEvents).toBe('none');expect(banner()[0].props.accessibilityElementsHidden).toBe(true);
 renderer.act(()=>jest.advanceTimersByTime(999));expect(banner().length).toBeGreaterThan(0);
 renderer.act(()=>jest.advanceTimersByTime(1));expect(banner()).toHaveLength(0);
 renderer.act(()=>tree.update(React.createElement(EntryWelcomeBanner)));expect(banner()).toHaveLength(0);
 renderer.act(()=>tree.unmount());
});
test('name lookup uses only a short public display name; missing or malformed metadata stays generic',()=>{
 expect(welcomeName({display_name:'  루틴 친구  '})).toBe('루틴 친구');
 expect(welcomeName({full_name:'민수'})).toBe('민수');
 expect(welcomeName({email:'private@example.com'})).toBe('');expect(welcomeName({name:{}})).toBe('');
});

test('an active tab request ends the greeting instead of covering loading or replaying it later',()=>{
 let tree:any;renderer.act(()=>{tree=renderer.create(React.createElement(EntryWelcomeBanner))});
 try{
  renderer.act(()=>beginTabMeasurement('Today','Study'));
  expect(tree.root.findAll((n:any)=>n.props.testID==='entry-welcome-banner')).toHaveLength(0);
  renderer.act(()=>finishTabMeasurement('Study',pendingTabMeasurement('Study')!));
  renderer.act(()=>tree.update(React.createElement(EntryWelcomeBanner)));
  expect(tree.root.findAll((n:any)=>n.props.testID==='entry-welcome-banner')).toHaveLength(0);
 }finally{renderer.act(()=>{const id=pendingTabMeasurement('Study');if(id!==null)finishTabMeasurement('Study',id);tree.unmount()})}
});
