/**
 * What to say on screen when something fails. Our own sentences are thrown as
 * plain Errors and shown as they are; a database or network error has a name
 * of its own and would only be noise, so it gets one short line instead.
 */
export const plainError = (err: unknown): string =>
  err instanceof Error && err.name === 'Error'
    ? err.message
    : 'That did not work. Try again.';
