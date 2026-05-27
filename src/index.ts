import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { createMcpServer } from "./mcp.js";

// Auth is intentionally disabled: Claude's custom-connector UI supports OAuth
// only, not static bearer tokens. Security model is obscurity of the
// workers.dev URL. src/auth.ts is kept for a future OAuth pass.

async function handleMcp(request: Request, env: Env): Promise<Response> {
  const server = createMcpServer(env);
  // sessionIdGenerator: undefined = stateless mode; one transport per request.
  const transport = new WebStandardStreamableHTTPServerTransport({ sessionIdGenerator: undefined });
  await server.connect(transport);
  return transport.handleRequest(request);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const { pathname } = new URL(request.url);

    if (pathname === "/health") {
      return new Response("ok", { status: 200 });
    }

    if (pathname === "/mcp") {
      return handleMcp(request, env);
    }

    return new Response("Not Found", { status: 404 });
  },
};
