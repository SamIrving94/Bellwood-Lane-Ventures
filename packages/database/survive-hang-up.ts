import type { Pool } from '@neondatabase/serverless';

/**
 * A database that hangs up must not take the whole server with it.
 *
 * The driver reports a dropped connection as an 'error' event, and Node
 * stops the process when nobody is listening for one. On 24 Dec 2026 the
 * database refused every query and closed the line after each: every visit to
 * the website form killed the server under it, along with anything still
 * running after the reply.
 *
 * Nothing is hidden by this. The query that was running still fails, and its
 * caller still gets the reason. The pool hears about connections at rest, the
 * client about one in use, so both are listened to.
 */
export function surviveHangUps(pool: Pool): void {
  const hungUp = (err: Error) => {
    console.warn('[database] the connection was dropped:', err.message);
  };
  pool.on('error', hungUp);
  pool.on('connect', (client) => {
    client.on('error', hungUp);
  });
}
