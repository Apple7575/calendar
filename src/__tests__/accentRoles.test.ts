import {accentRoles, AccentRole} from '../theme/accentRoles';

// Independent design contract snapshot, diana-accent-r1/palette.json.
const approved = {
  light: {
    learning: {ink: '#345D80', soft: '#EBF1F7', icon: '#3D668A'},
    rest: {ink: '#70543E', soft: '#F3ECE5', icon: '#7C5D43'},
    record: {ink: '#795269', soft: '#F5EDF2', icon: '#825A72'},
  },
  dark: {
    learning: {ink: '#B7D4EF', soft: '#1B2937', icon: '#A5C8E8'},
    rest: {ink: '#E3C7AB', soft: '#30271F', icon: '#D6BA9E'},
    record: {ink: '#E4BED3', soft: '#30222B', icon: '#D8ADC5'},
  },
};
function luminance(hex: string) {
  const rgb = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map(v => v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return rgb[0] * 0.2126 + rgb[1] * 0.7152 + rgb[2] * 0.0722;
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe('approved secondary accent contract', () => {
  it.each([false, true])('returns exact design palette for isDark=%s without changing input', isDark => {
    const theme = Object.freeze({isDark});
    expect(accentRoles(theme)).toEqual(isDark ? approved.dark : approved.light);
    expect(theme).toEqual({isDark});
    expect(Object.isFrozen(accentRoles(theme))).toBe(true);
    expect(Object.isFrozen(accentRoles(theme).learning)).toBe(true);
  });
  it.each([false, true])('retains label/icon contrast on approved surfaces, isDark=%s', isDark => {
    const palette = accentRoles({isDark});
    const surfaces = isDark ? ['#000000', '#161616'] : ['#F8F5EE', '#FFFDF9'];
    for (const role of Object.keys(palette) as AccentRole[]) {
      for (const surface of [...surfaces, palette[role].soft]) {
        expect(contrast(palette[role].ink, surface)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(palette[role].icon, surface)).toBeGreaterThanOrEqual(3);
      }
    }
  });
});
