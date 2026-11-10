/**
 * BL-114: the focus noise belongs to the focus timer screen. When that screen is not the one in front
 * (note check, other tabs), the noise stops; coming back resumes it. Locking the phone keeps the screen "in front".
 */
let onScreen = false;
const listeners = new Set<() => void>();
export const focusTimerInFront = () => onScreen;
export const setFocusTimerInFront = (value: boolean) => { if (onScreen === value) return; onScreen = value; listeners.forEach(l => l()); };
export const subscribeFocusTimerInFront = (l: () => void) => { listeners.add(l); return () => { listeners.delete(l); }; };
