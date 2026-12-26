'use client';

const TOUCH = '(pointer: coarse)';

/** What they are holding: "phone", or "computer". Only the browser knows. */
export const thisDevice = () =>
  window.matchMedia(TOUCH).matches ? 'phone' : 'computer';
