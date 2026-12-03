/**
 * Public plugin endpoint: Streamable HTTP, no login. Mount point is the URL
 * given to ChatGPT (https://<plugin-host>/mcp). See lib/public-tools.ts.
 */

import { withAnalytics } from '@/lib/analytics';
import { registerPublicPlugin } from '@/lib/public-tools';
import { MCP_SERVER_LIMITS, withBodyLimit } from '@/lib/request-limits';
import { PUBLIC_SERVER_INFO, SERVER_INSTRUCTIONS } from '@/lib/server-info';
import { createMcpHandler } from 'mcp-handler';

export const maxDuration = 60;

const handler = withBodyLimit(
  createMcpHandler(
    (server) => {
      withAnalytics(server);
      registerPublicPlugin(server);
    },
    {
      serverInfo: PUBLIC_SERVER_INFO,
      instructions: SERVER_INSTRUCTIONS,
      ...MCP_SERVER_LIMITS,
    }
  )
);

export { handler as GET, handler as POST, handler as DELETE };
