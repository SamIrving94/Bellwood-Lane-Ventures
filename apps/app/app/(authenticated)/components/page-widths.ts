/**
 * How wide a page gets, with its margins. In a file of its own, because the
 * bar (in the browser) and the page (on the server) must agree: the page's
 * own buttons stand on the edge its content ends on.
 */
export const WIDTHS = {
  /** Something to read, or one column of settings. */
  text: 'max-w-[47rem]',
  normal: 'max-w-[69rem]',
  wide: 'max-w-[85rem]',
  /** The board: as wide as the screen. */
  full: 'max-w-none',
} as const;

export type PageWidth = keyof typeof WIDTHS;

/**
 * Where everything on a page starts: the same line on every page, however
 * wide the page is, so a heading never jumps sideways between two of them.
 */
export const MARGINS = 'mx-auto w-full px-4 md:mx-0 md:px-10';

/** Home: one column, and what can wait beside it where there is room. */
export const HOME_GRID = `${MARGINS} flex max-w-[47rem] flex-col pt-1 pb-10 md:pt-5 @4xl:grid @4xl:max-w-[72rem] @4xl:grid-cols-[minmax(0,1fr)_20rem] @4xl:gap-14`;
