# Adventure Tracker agent guide

Shared instructions for Codex and Claude.
Read the [README](README.md) for the tool
contract, project layout, and deployment
notes. Follow [REVIEWING.md](REVIEWING.md)
for reviews and sign-offs.

## Where to work

Adventure Tracker is a TypeScript MCP
server on Cloudflare Workers with D1.
Use Node.js 22, matching GitHub Actions.
No Mac or local iPhone build is needed.

- Branch from current `main`. Use
  `codex/<description>` for Codex work
  or `claude/<description>` for Claude
  work. Open a scoped PR against `main`.
- Check the current head before pushing.
  Do not overwrite another agent's work.
  The maintainer does every merge.
- This guide is shared. Change it here
  rather than duplicating it in
  `CLAUDE.md`.

## Checks

```sh
npm ci
npm run typecheck
npm test
npm run check
```

The `Test` workflow runs on PRs and on
pushes to `main`. It installs dependencies
and runs type checking and Vitest on
Linux; `npm run check` runs Biome locally.
Read the failing job before blaming a
change. Say which checks ran and which
didn't. Use local Workers/D1 test fixtures
for changes to behavior or storage.

## Preserve the game contract

- Tool descriptions are part of the
  play experience. Don't shorten or
  rewrite them unless changing that
  behavior is the point of the PR.
- Keep patch updates atomic and return
  the resulting state. Use tests for
  changes to patches, persistence,
  tool calls, or dice behavior.
- Keep runtime, auth, migrations, and
  deploy changes out of docs-only PRs.

## Production boundaries

The deployed Worker and D1 contain live
campaign state. Use the local test
database, not a live MCP endpoint, for
verification. Do not run `npm run deploy`,
apply remote D1 migrations, or read or
write live campaigns without the
maintainer's authorization. Cloudflare
deploys from `main`; don't merge as a
shortcut to test. Never commit secrets,
live campaign state, or connector URLs.
