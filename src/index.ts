import { WebStandardStreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/webStandardStreamableHttp.js";
import { checkAuth } from "./auth.js";
import { createMcpServer } from "./mcp.js";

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
      if (!checkAuth(request, env)) {
        return new Response("Unauthorized", {
          status: 401,
          headers: { "WWW-Authenticate": "Bearer" },
        });
      }
      return handleMcp(request, env);
    }

    return new Response("Not Found", { status: 404 });
  },
};
