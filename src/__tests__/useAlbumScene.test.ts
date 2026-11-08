// BL-79: a finish screen writes its friend once. A failure here must never touch the finish screen.
import React from 'react';
import { albumView, recordAlbumScene } from '../lib/friendAlbum';
import { emptyData } from '../lib/routineModel';

let mockContext: any;
jest.mock('../features/routine/RoutineProvider', () => ({ useRoutine: () => mockContext }));
const renderer = require('react-test-renderer');
const { useAlbumScene } = require('../features/routine/useAlbumScene');

const DAY = '2026-11-03', WEEK = '2026-11-02';
const bear = { friend: 'C01', action: 'A25', place: 'morning' } as const;
const Probe = ({ scene }: { scene: typeof bear | null }) => { useAlbumScene(scene); return null; };
const show = async (scene: typeof bear | null) => { let tree: any; await renderer.act(async () => { tree = renderer.create(React.createElement(Probe, { scene })); }); return tree; };

beforeEach(() => {
  mockContext = { data: emptyData(), dayKey: DAY, ready: true, update: jest.fn(async (fn: any) => { mockContext.data = fn(mockContext.data); }) };
});

test('writes a scene when it appears', async () => {
  await show(bear);
  expect(albumView(mockContext.data, WEEK).scenes.map((s: any) => s.action)).toEqual(['A25']);
});
test('does not save when that scene is already written for today', async () => {
  mockContext.data = recordAlbumScene(mockContext.data, bear, DAY);
  await show(bear);
  expect(mockContext.update).not.toHaveBeenCalled();
});
test('does nothing without a scene', async () => {
  await show(null);
  expect(mockContext.update).not.toHaveBeenCalled();
});
test('waits until the record has loaded', async () => {
  mockContext.ready = false;
  await show(bear);
  expect(mockContext.update).not.toHaveBeenCalled();
});
test('a failed save stays quiet', async () => {
  mockContext.update = jest.fn(() => Promise.reject(new Error('no')));
  await expect(show(bear)).resolves.toBeDefined();
});
test('does not write again when the screen redraws', async () => {
  const tree = await show(bear);
  await renderer.act(async () => tree.update(React.createElement(Probe, { scene: { ...bear } })));
  expect(mockContext.update).toHaveBeenCalledTimes(1);
});

test('the reward screen records its first page, so moving to the second page adds no scene', () => {
  const src = require('fs').readFileSync(require('path').join(__dirname, '../features/routine/EarnedRewardScreen.tsx'), 'utf8');
  expect(src).toContain("useAlbumScene({friend:'C03',action:firstPageAction,place:'study'})");
  expect(src).toContain("const action=page===1?'A24':firstPageAction");
  expect(src.split('\n').find((l: string) => l.includes('const firstPageAction='))).not.toContain('page');
});
