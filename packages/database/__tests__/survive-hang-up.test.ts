import { Pool, neonConfig } from '@neondatabase/serverless';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import ws, { WebSocketServer } from 'ws';
import { surviveHangUps } from '../survive-hang-up';

/**
 * The real driver, against a stand-in that signs you in, refuses the first
 * query and hangs up: what the live database did on 24 Dec 2026. Without
 * surviveHangUps the 'error' event has no listener, Node throws it, and
 * Vitest fails the run on the uncaught exception.
 */

const message = (type: string, body: Buffer) => {
  const head = Buffer.alloc(5);
  head.write(type, 0);
  head.writeInt32BE(4 + body.length, 1);
  return Buffer.concat([head, body]);
};
const signedIn = () => {
  const auth = (kind: number) => {
    const body = Buffer.alloc(4);
    body.writeInt32BE(kind);
    return message('R', body);
  };
  return Buffer.concat([auth(3), auth(0), message('Z', Buffer.from('I'))]);
};
const refused = () =>
  message(
    'E',
    Buffer.from(
      'SERROR\0C53000\0MYour account or project has exceeded the quota.\0\0'
    )
  );

let server: WebSocketServer;

beforeEach(async () => {
  server = new WebSocketServer({ port: 0, host: '127.0.0.1' });
  await new Promise((resolve) => server.once('listening', resolve));
  server.on('connection', (socket) => {
    let heard = '';
    socket.on('message', (data) => {
      if (!heard) {
        socket.send(signedIn());
      }
      // The driver may send its first query in the same breath as the
      // password, so look for the query, not for a second message.
      heard += data.toString();
      if (heard.includes('BEGIN')) {
        socket.send(refused());
        socket.close();
      }
    });
  });
  neonConfig.webSocketConstructor = ws;
  neonConfig.useSecureWebSocket = false;
  neonConfig.wsProxy = () =>
    `127.0.0.1:${(server.address() as { port: number }).port}/v2`;
});

afterEach(() => {
  server.close();
  vi.restoreAllMocks();
});

describe('when the database refuses a query and hangs up', () => {
  it.each(['in use', 'put back'])(
    'the query fails, and the process lives (connection %s)',
    async (where) => {
      const said = vi
        .spyOn(console, 'warn')
        .mockImplementation(() => undefined);
      const pool = new Pool({
        connectionString: 'postgres://u:p@db.test/kept?sslmode=disable',
      });
      surviveHangUps(pool);

      const client = await pool.connect();
      await expect(client.query('BEGIN')).rejects.toMatchObject({
        code: '53000',
      });
      if (where === 'put back') {
        client.release();
      }
      await vi.waitFor(
        () =>
          expect(said).toHaveBeenCalledWith(
            '[database] the connection was dropped:',
            'Connection terminated unexpectedly'
          ),
        { timeout: 3000 }
      );
      if (where === 'in use') {
        client.release();
      }
    }
  );
});
