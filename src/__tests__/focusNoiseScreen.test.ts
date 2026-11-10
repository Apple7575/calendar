import fs from 'fs';
import path from 'path';
import {focusTimerInFront, setFocusTimerInFront, subscribeFocusTimerInFront} from '../lib/focusNoiseScreen';
const read = (p: string) => fs.readFileSync(path.join(__dirname, '..', p), 'utf8');
// BL-114: 집중 화면이 앞에 없으면(필기 확인 등) 집중 소리를 멈춘다.
test('front flag notifies only on change', () => {
  const calls: boolean[] = []; const off = subscribeFocusTimerInFront(() => calls.push(focusTimerInFront()));
  setFocusTimerInFront(true); setFocusTimerInFront(true); setFocusTimerInFront(false); off(); setFocusTimerInFront(true); setFocusTimerInFront(false);
  expect(calls).toEqual([true, false]);
});
test('host plays only when the focus timer screen is in front; the screen reports it', () => {
  expect(read('features/routine/FocusNoise.tsx')).toMatch(/inFront && shouldPlayFocusNoise\(choice, data\.bookTimer\)/);
  const screen = read('features/routine/FocusTimerScreen.tsx');
  expect(screen).toMatch(/useIsFocused\(\)/);
  expect(screen).toMatch(/return\(\)=>setFocusTimerInFront\(false\)/);
});
