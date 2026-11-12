import type {Theme} from './themes';

export type AccentRole = 'learning' | 'rest' | 'record';
export type AccentColors = Readonly<{ink: string; soft: string; icon: string}>;
export type AccentRoles = Readonly<Record<AccentRole, AccentColors>>;

// Diana diana-accent-r1. Small role labels/icons only; semantic UI colors take priority.
const light: AccentRoles = Object.freeze({
  learning: Object.freeze({ink: '#345D80', soft: '#EBF1F7', icon: '#3D668A'}),
  rest: Object.freeze({ink: '#70543E', soft: '#F3ECE5', icon: '#7C5D43'}),
  record: Object.freeze({ink: '#795269', soft: '#F5EDF2', icon: '#825A72'}),
});
const dark: AccentRoles = Object.freeze({
  learning: Object.freeze({ink: '#B7D4EF', soft: '#1B2937', icon: '#A5C8E8'}),
  rest: Object.freeze({ink: '#E3C7AB', soft: '#30271F', icon: '#D6BA9E'}),
  record: Object.freeze({ink: '#E4BED3', soft: '#30222B', icon: '#D8ADC5'}),
});

/** One role per screen, at most two small accents. No CTA/status/animal recoloring. */
export function accentRoles(theme: Pick<Theme, 'isDark'>): AccentRoles {
  return theme.isDark ? dark : light;
}
