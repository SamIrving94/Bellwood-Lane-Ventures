/** Small things about how words sit on a line. Pure. */

/** "4 days late" does not leave its 4 at the end of a line. */
export const together = (text: string): string =>
  text.replace(/(\d) (?=[a-z])/g, '$1\u00a0').replace(/sq ft/g, 'sq\u00a0ft');
