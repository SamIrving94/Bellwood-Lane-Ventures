/**
 * Wait for `work`, but only so long: past `ms` this rejects, and the caller
 * treats it like any other failure.
 *
 * For the few places where a database that hangs is as bad as one that says
 * no. The driver has no time limit of its own, and a seller looking at
 * "Sending…" will not wait long.
 *
 * The work itself is not stopped, and may still finish later.
 */
export async function withinTime<T>(
  work: PromiseLike<T>,
  ms: number
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const tooLong = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`No answer within ${ms} ms`)),
      ms
    );
  });
  try {
    return await Promise.race([work, tooLong]);
  } finally {
    clearTimeout(timer);
  }
}
