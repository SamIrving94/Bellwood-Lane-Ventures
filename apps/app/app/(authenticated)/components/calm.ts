/** They asked their phone or computer for less movement. */
export const isCalm = (): boolean =>
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** How to scroll to something: gliding, or at once for those who asked. */
export const glideTo = (): ScrollBehavior => (isCalm() ? 'instant' : 'smooth');
