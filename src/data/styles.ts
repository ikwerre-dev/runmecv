/** The CV layouts. Each one is a stylesheet of the same id in src/templates/styles. */
export const STYLES = [
  { id: 'zurich', name: 'Zurich', about: 'Swiss grid, big type, dates in the margin' },
  { id: 'milan', name: 'Milan', about: 'Magazine serif with a large opening line' },
  { id: 'copenhagen', name: 'Copenhagen', about: 'Calm colour band and project cards' },
  { id: 'berlin', name: 'Berlin', about: 'Loud header and a career timeline' },
  { id: 'new-york', name: 'New York', about: 'One classic column, safest for applicant tracking systems' },
] as const;

export type StyleId = (typeof STYLES)[number]['id'];

export const isStyle = (id: unknown): id is StyleId => STYLES.some((style) => style.id === id);
