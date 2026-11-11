import React from 'react';
import {ActivityIndicator, View} from 'react-native';
const renderer = require('react-test-renderer');
const {act} = renderer;

let mockPrimary = '#3E6A2A';
jest.mock('../theme/ThemeContext', () => ({useTheme: () => ({colors: {primary: mockPrimary}})}));
jest.mock('../features/routine/ui', () => {
  const React = require('react');
  const {Text} = require('react-native');
  return {Copy: ({children, style}: {children: React.ReactNode; style?: object}) => React.createElement(Text, {style}, children)};
});
import {LoadingNotice, LoadingNoticeProps} from '../features/routine/LoadingNotice';

describe('LoadingNotice: delayed, task-scoped busy leaf', () => {
  let tree: any;
  const props = (extra: Partial<LoadingNoticeProps> = {}): LoadingNoticeProps => ({status: 'loading', label: '기록을 불러오는 중이에요', ...extra});
  const mount = (value = props()) => act(() => {tree = renderer.create(React.createElement(LoadingNotice, value));});
  const update = (value: LoadingNoticeProps) => act(() => tree.update(React.createElement(LoadingNotice, value)));
  const advance = (ms: number) => act(() => jest.advanceTimersByTime(ms));
  beforeAll(() => {(globalThis as any).IS_REACT_ACT_ENVIRONMENT = true;});
  beforeEach(() => {jest.useFakeTimers();mockPrimary = '#3E6A2A';});
  afterEach(() => {if (tree) act(() => tree.unmount());tree = undefined;expect(jest.getTimerCount()).toBe(0);jest.useRealTimers();});

  it.each(['idle', 'success', 'error'] as const)('does not show or schedule %s', status => {
    mount(props({status}));expect(tree.toJSON()).toBeNull();expect(jest.getTimerCount()).toBe(0);
  });
  it('shows spinner and one named indeterminate busy group only after the delay', () => {
    mount();advance(199);expect(tree.toJSON()).toBeNull();advance(1);
    const group = tree.root.findAllByType(View).find((v: any) => v.props.accessibilityRole === 'progressbar');
    expect(group.props.accessibilityLabel).toBe('기록을 불러오는 중이에요');
    expect(group.props.accessibilityState).toEqual({busy: true});
    expect(group.props['aria-busy']).toBe(true);
    expect(group.props.accessibilityValue).toBeUndefined();
    expect(tree.root.findByType(ActivityIndicator).props.size).toBe('small');
    expect(JSON.stringify(tree.toJSON())).not.toContain('%');
  });
  it('finishing before the delay cancels the pending reveal', () => {
    mount();advance(120);update(props({status: 'success'}));
    expect(jest.getTimerCount()).toBe(0);advance(1000);expect(tree.toJSON()).toBeNull();
    update(props());advance(199);expect(tree.toJSON()).toBeNull();advance(1);expect(tree.toJSON()).not.toBeNull();
  });
  it('failure hides an already visible notice immediately', () => {
    mount();advance(200);expect(tree.toJSON()).not.toBeNull();
    update(props({status: 'error'}));expect(tree.toJSON()).toBeNull();expect(jest.getTimerCount()).toBe(0);
  });
  it('blur cancels before reveal and requires a fresh delay on return', () => {
    mount();advance(120);update(props({active: false}));advance(1000);expect(tree.toJSON()).toBeNull();
    update(props({active: true}));advance(199);expect(tree.toJSON()).toBeNull();advance(1);expect(tree.toJSON()).not.toBeNull();
  });
  it('blur also hides a visible notice without leaving busy content behind', () => {
    mount();advance(200);update(props({active: false}));expect(tree.toJSON()).toBeNull();
  });
  it('unmount clears its timer rather than updating an abandoned screen', () => {
    mount();advance(120);expect(jest.getTimerCount()).toBe(1);act(() => tree.unmount());tree = undefined;
    expect(jest.getTimerCount()).toBe(0);advance(1000);
  });
  it('a different task description cancels the previous reveal', () => {
    mount();advance(150);update(props({label: '파일을 준비하는 중이에요'}));advance(50);expect(tree.toJSON()).toBeNull();
    advance(150);expect(JSON.stringify(tree.toJSON())).toContain('파일을 준비하는 중이에요');
    expect(JSON.stringify(tree.toJSON())).not.toContain('기록을 불러오는 중이에요');
  });
  it('unrelated rerenders do not keep postponing a slow task', () => {
    mount();advance(100);update(props());advance(100);expect(tree.toJSON()).not.toBeNull();
  });
  it('supports explicit immediate display without creating a timer', () => {
    mount(props({delayMs: 0}));expect(tree.toJSON()).not.toBeNull();expect(jest.getTimerCount()).toBe(0);
  });
  it('invalid delay falls back safely and an empty label still names the task', () => {
    mount(props({delayMs: NaN, label: '  '}));advance(199);expect(tree.toJSON()).toBeNull();advance(1);
    expect(JSON.stringify(tree.toJSON())).toContain('불러오는 중이에요');
  });
  it('uses the current theme spinner color without a new accent palette', () => {
    mockPrimary = '#C4EA89';mount();advance(200);
    expect(tree.root.findByType(ActivityIndicator).props.color).toBe('#C4EA89');
  });
});
