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
```

The `Test` workflow runs on PRs and on
pushes to `main`. It installs dependencies
and runs type checking and Vitest on
Linux. Read the failing job before
blaming a change. Say which checks ran
and which didn't.

Do not use `npm run check` as a gate yet:
the existing `biome.json` has legacy
settings that the installed Biome 2
rejects. Migrate it and restore the check
in a separate PR.

Storage tests use Miniflare's local D1.
`test/storage.test.ts` creates the schema
from `SCHEMA_STATEMENTS`; it does not run
`migrations/`. Add a new numbered SQL
migration for any schema change and
update that fixture in the same PR,
including relevant indexes.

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
