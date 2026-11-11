import React from 'react';
import {beginTabMeasurement,cancelTabMeasurement,finishTabMeasurement,pendingTabMeasurement} from '../lib/tabPerformance';
import {TabTransitionFeedback} from '../navigation/TabTransitionFeedback';
const renderer=require('react-test-renderer');
jest.mock('../theme/ThemeContext',()=>({useTheme:()=>({colors:{card:'#fff',text:'#222',primary:'#579'}})}));
jest.mock('react-native-safe-area-context',()=>({useSafeAreaInsets:()=>({top:0})}));
beforeAll(()=>{(globalThis as any).IS_REACT_ACT_ENVIRONMENT=true;require('react-native').AppState.currentState='active'});
beforeEach(()=>{jest.useFakeTimers();for(const route of ['Today','Study','GoalTab','Records'] as const)cancelTabMeasurement(route)});
afterEach(()=>jest.useRealTimers());
const nodes=(tree:any)=>tree.root.findAll((n:any)=>n.props.testID==='tab-transition-feedback');

test('fast tabs do not flash a spinner; slow tabs show only the latest request and clear on readiness',()=>{
 let tree:any;renderer.act(()=>{tree=renderer.create(React.createElement(TabTransitionFeedback))});
 renderer.act(()=>beginTabMeasurement('Today','Study'));const stale=pendingTabMeasurement('Study')!;
 renderer.act(()=>jest.advanceTimersByTime(119));expect(nodes(tree)).toHaveLength(0);
 renderer.act(()=>finishTabMeasurement('Study',stale));renderer.act(()=>jest.advanceTimersByTime(1));expect(nodes(tree)).toHaveLength(0);
 renderer.act(()=>beginTabMeasurement('Study','GoalTab'));renderer.act(()=>jest.advanceTimersByTime(120));expect(nodes(tree).length).toBeGreaterThan(0);
 renderer.act(()=>beginTabMeasurement('GoalTab','Records'));renderer.act(()=>finishTabMeasurement('Study',stale));expect(nodes(tree)).toHaveLength(0);
 renderer.act(()=>jest.advanceTimersByTime(120));expect(nodes(tree)[0].props.accessibilityLabel).toBe('기록 불러오는 중');
 renderer.act(()=>finishTabMeasurement('Records',pendingTabMeasurement('Records')!));expect(nodes(tree)).toHaveLength(0);
 renderer.act(()=>tree.unmount());
});

test('a lost request expires and never leaves a permanent loading overlay',()=>{
 let tree:any;renderer.act(()=>{tree=renderer.create(React.createElement(TabTransitionFeedback))});
 renderer.act(()=>beginTabMeasurement('Today','Study'));renderer.act(()=>jest.advanceTimersByTime(120));expect(nodes(tree).length).toBeGreaterThan(0);
 renderer.act(()=>jest.advanceTimersByTime(10000));expect(nodes(tree)).toHaveLength(0);expect(pendingTabMeasurement('Study')).toBeNull();
 renderer.act(()=>tree.unmount());
});

test('leaving the tab root cancels its pending request before a later entry',()=>{
 let tree:any;renderer.act(()=>{tree=renderer.create(React.createElement(TabTransitionFeedback));beginTabMeasurement('Today','Study')});
 expect(pendingTabMeasurement('Study')).not.toBeNull();
 renderer.act(()=>tree.unmount());expect(pendingTabMeasurement('Study')).toBeNull();
});
