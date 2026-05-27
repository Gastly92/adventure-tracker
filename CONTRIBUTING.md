# Contributing

## Running tests locally

```bash
npm install
npm test          # run all tests once
npm run test:watch  # watch mode
```

Tests run inside Cloudflare's Workers runtime via `@cloudflare/vitest-pool-workers`. No wrangler account or D1 database needed — the pool uses Miniflare with a local SQLite instance.

## Type checking

```bash
npm run typecheck
```

## Linting and formatting

```bash
npm run check     # lint
npm run format    # auto-format
```

## Project layout

```
src/
  index.ts    worker entry, routing
  mcp.ts      MCP server, all tool definitions
  state.ts    patch engine ($set / $inc / $push / $pull / $unset)
  storage.ts  D1 layer
  dice.ts     dice expression parser and roller
  auth.ts     bearer token check

test/
  state.test.ts    patch semantics
  dice.test.ts     dice parser edge cases
  storage.test.ts  D1 round-trip tests

migrations/
  0001_init.sql    initial schema (campaigns + entries tables)
```

## Deploying

See the Deployment section in README.md. The short version: push to main, Cloudflare's GitHub integration deploys automatically once the repo is wired up in the dashboard.

To apply the D1 schema on a new database:

```bash
wrangler d1 execute adventure-tracker --file=migrations/0001_init.sql
```
