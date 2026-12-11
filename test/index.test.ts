import { env } from "cloudflare:test";
import { describe, expect, it } from "vitest";
import worker from "../src/index";

const TOKEN = "test-token-0123456789";

function mcpRequest(headers: Record<string, string> = {}): Request {
  return new Request("https://example.com/mcp", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json, text/event-stream",
      ...headers,
    },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "initialize",
      params: {
        protocolVersion: "2025-06-18",
        capabilities: {},
        clientInfo: { name: "test", version: "0" },
      },
    }),
  });
}

function call(request: Request, token: string | undefined) {
  return worker.fetch(request, { ...env, AUTH_TOKEN: token as string });
}

describe("/mcp auth", () => {
  it("accepts the right bearer token", async () => {
    const res = await call(mcpRequest({ Authorization: `Bearer ${TOKEN}` }), TOKEN);
    expect(res.status).toBe(200);
  });

  it("rejects a request with no Authorization header", async () => {
    const res = await call(mcpRequest(), TOKEN);
    expect(res.status).toBe(401);
    expect(res.headers.get("WWW-Authenticate")).toMatch(/^Bearer/);
  });

  it("rejects a wrong token", async () => {
    const res = await call(mcpRequest({ Authorization: "Bearer wrong" }), TOKEN);
    expect(res.status).toBe(401);
  });

  it("rejects the token without the Bearer prefix", async () => {
    const res = await call(mcpRequest({ Authorization: TOKEN }), TOKEN);
    expect(res.status).toBe(401);
  });

  it("fails closed when AUTH_TOKEN is not set", async () => {
    for (const token of [undefined, ""]) {
      const res = await call(mcpRequest({ Authorization: "Bearer " }), token);
      expect(res.status).toBe(503);
    }
  });

  it("keeps /health open", async () => {
    const res = await call(new Request("https://example.com/health"), TOKEN);
    expect(res.status).toBe(200);
    expect(await res.text()).toBe("ok");
  });
});
