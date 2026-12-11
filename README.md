# adventure-tracker

An MCP server for running solo tabletop
adventures inside a Claude conversation.

Adventure-tracker holds the durable state of
your game — character sheet, inventory, gold,
NPCs, quest threads, session log — so Claude
doesn't have to track it in context and you
don't have to copy-paste a character sheet
between sessions. The model narrates and
adjudicates; the server remembers and rolls.

Multi-campaign by design. Run as many
parallel adventures as you want from one
deployment. Start a new conversation, point
Claude at the server, list your campaigns,
load one, keep playing.

## iPhone app

This repo also holds One Very Last Story, a
native iPhone app in progress (`project.yml`,
`OneVeryLastStory/`, its tests and
`site/`). It comes from the
[iOS template](https://github.com/Gastly92/ios-template)
and builds, tests and ships to TestFlight
entirely in GitHub Actions. See
[AGENTS.md](AGENTS.md) for how it is built
and [docs/ROADMAP.md](docs/ROADMAP.md) for
the plan. The MCP server below works as
before.

## Why this exists

Solo TTRPG-style play with a language model
works well for a session or two, then drifts.
The model loses track of gold totals, forgets
which dagger you lost, quietly upgrades your
inventory because the story flows better.
Dice rolls are imagined rather than rolled. A
new conversation starts with no memory of the
last one.

Adventure-tracker fixes this by moving state
and randomness out of the model and into a
small persistent service Claude can call via
tools. The model focuses on narration and
adjudication. The server holds the ledger and
rolls the dice.

## What it is

A small MCP server exposing a focused set of
tools for campaign state management and dice
rolling. Storage is Cloudflare D1 (SQLite at
the edge). Transport is HTTP so it works from
the Claude mobile app, the desktop app, and
the web app without any local install.
`/mcp` requires a bearer token (see Auth).

## Design principles

**Schema-light.** Each campaign is stored as
a single JSON document. The server does not
model "inventory items" or "status effects"
or "spell slots" as separate tables. The
shape of the state is the model's
responsibility, evolving turn by turn. The
server only persists what it is given.

**Patch-based updates.** State mutations are
expressed as patches with explicit operators
(`$set`, `$inc`, `$push`, `$pull`, `$unset`),
applied atomically. The model says what
changed; the server applies it. No round
trips to read-then-write.

**Return the new state.** Every mutation
returns the updated state so the model never
has to call get-after-set.
Round-trip-minimizing is the whole point.

**Self-documenting through state shape.** No
separate "rules" or "premise" fields. A new
conversation loading a campaign reads the
state's structure and infers conventions from
it. The narrative builds its own mechanics
over time.

**Honest dice.** Rolls happen server-side via
a real PRNG, with the expression and result
both logged. The model commits to a check and
DC before rolling. No fudging.

**One user, one secret.** A single bearer
token guards `/mcp`. No accounts, no roles,
no sharing.

## Tool surface

> **Note for maintainers:** the tool
> descriptions are runtime UX, not
> documentation. The model reads them every
> single session and behaves accordingly. The
> `campaign_create` "be thorough with
> starting state" description is load-bearing
> — it is the reason characters get
> undergarments and a bone bead on a wrist
> cord instead of "HP 10, sword." Do not trim
> these descriptions for brevity. If you
> change a description, you are changing how
> the game plays.

```
campaign_create(name, initial_state?) -> { campaign_id, name, state }
  Create a new campaign. Generate a thorough starting state. A character
  is more than HP and gold — capture the full lived kit. Be generous with
  inventory detail: undergarments, every small possession, the half-empty
  waterskin, the bone bead on a wrist cord. Depth here pays off in
  immersion for the rest of the campaign.

campaign_list() -> [{ campaign_id, name, updated_at }]
campaign_load(campaign_id_or_name) -> { campaign_id, name, state, recent_log }
campaign_delete(campaign_id_or_name) -> { ok, deleted }

state_get(campaign_id_or_name, path?) -> value at JSON path, or full state
state_update(campaign_id_or_name, patch) -> new state

log_append(campaign_id_or_name, entry) -> ok
log_tail(campaign_id_or_name, n?) -> recent entries (default 20, max 500)

note_append(campaign_id_or_name, text, tags?) -> ok
note_search(campaign_id_or_name, query) -> matching notes

roll(expression, label?) -> { expression, rolls, modifier, total, label? }
```

Every tool that operates on an existing
campaign accepts either the campaign UUID or
its exact name, so the model can use the
campaign name as a durable handle throughout
a session.

### Patch semantics

A patch is a nested object where leaf values
are operator objects. Operators:

- `$set` — replace the value at the path
- `$inc` — add a number (negative to
  subtract); the field must already exist as
  a number. For a field's first write, use
  `$set`; use `$inc` only on subsequent
  numeric changes. New stats, new mechanics,
  and new categories can appear mid-campaign
  at any time — introduce them with `$set`.
- `$push` — append to an array (single value
  or array of values); creates the array if
  absent
- `$pull` — remove matching values from an
  array using `===` equality; works for
  primitives (strings, numbers, booleans)
  only — object values are compared by
  reference, not structure
- `$unset` — delete the key

Example:

```json
{
  "character": {
    "hp": { "$inc": -3 },
    "gold": { "$inc": 52 },
    "inventory": { "$push": "poisoned dagger" },
    "conditions": { "$pull": "prone" }
  },
  "npcs": {
    "Anneli": {
      "disposition": { "$set": "wary" }
    }
  }
}
```

Patches apply atomically. If any operation
fails, the whole patch is rejected and the
state is unchanged. Descending into a path
whose existing value is not a plain object (a
string, array, or null) is an error rather
than a silent overwrite, so a malformed patch
can never quietly destroy data.

### A worked example: starting state

This is what a thorough starting state looks
like for a single-character campaign. The
shape is illustrative, not prescriptive —
every character will have their own.

```json
{
  "character": {
    "name": "Vex",
    "class": "rogue",
    "level": 3,
    "hp": { "current": 18, "max": 24 },
    "ac": 14,
    "gold": 47,
    "inventory": [
      "linen shift, threadbare",
      "dark grey wool shirt, mended at the left elbow",
      "black canvas trousers, reinforced knees",
      "soft leather boots, near-silent on stone (Karah-made)",
      "dark wool cloak with hidden pocket of holding sewn into the lining",
      "plain leather belt",
      "thin cord wrist bracelet with a single carved bone bead",
      "primary dagger",
      "backup dagger",
      "throwing dagger",
      "shortbow (faint old crack on the upper limb)",
      "6 regular arrows",
      "2 poisoned arrows",
      "Karah-made lockpicks, oiled",
      "20ft blackened silk rope",
      "folding three-tined grappling hook",
      "vial of hound poison",
      "3 scrolls of invisibility",
      "flint and steel",
      "small whetstone",
      "thumb-sized mirror",
      "waterskin, half full",
      "two days of rations: bread, cheese, dried figs"
    ]
  },
  "companions": {},
  "npcs": {
    "Sefa": {
      "location": "Crooked Fig, Solrest",
      "disposition": "quiet friend",
      "notes": "barkeep, sees more than she says"
    }
  },
  "quests": {
    "active": ["return to Solrest for Hadi's eggs", "find Lyssa Venn in Ravenmoor"]
  }
}
```

The model can structure the state however
suits the campaign — a noble's sheet will
look different from a sailor's, a wizard's
different from a rogue's. The point is
texture and specificity, not a fixed schema.

### Dice expressions

The `roll` tool accepts standard dice
notation:

- `1d20` — one twenty-sided die
- `2d6+3` — two six-sided dice plus three
- `1d20+6` — d20 with a modifier
- `4d6kh3` — four d6, keep highest three
  (ability score rolls)
- `2d20kh1` — advantage
- `2d20kl1` — disadvantage

Returns the expression, each individual roll,
the modifier, the total, and an optional
caller-supplied label like `"Stealth vs DC
15"` for log clarity. Randomness comes from
`crypto.getRandomValues`, not `Math.random`.

### Log vs notes

Two distinct streams, deliberately:

- **Log** is structured timeline entries —
  "Vex killed the gangplank guard with a
  poisoned arrow." Append-only,
  chronological, used for session history and
  recap.
- **Notes** are freeform model-managed memory
  — facts the model needs to remember that
  don't fit the structured state. "Anneli
  suspects Vex is still in Solrest."
  Searchable by tag and substring.

## Storage

Cloudflare D1. Two tables:

- `campaigns(id, name, state_json,
  created_at, updated_at)`
- `entries(id, campaign_id, kind,
  content_json, created_at)` — holds both log
  and notes, distinguished by `kind`.

The initial schema lives in
`migrations/0001_init.sql`. The whole state
document is rewritten on each `state_update`.
D1 handles concurrency. At expected scale
(one user, mutations on the order of one per
turn), this is trivially fast enough.

## Auth

Single bearer token stored as a Workers
secret (`AUTH_TOKEN`). Requests to `/mcp`
must include `Authorization: Bearer <token>`
or get a 401. If the secret isn't set, `/mcp`
answers 503 rather than serving campaigns
openly. `/health` is always open.

Claude's custom connector sends the token:
add the connector with the **API key**
sign-in method, paste the token, and choose
**Authorization: Bearer** under **Send as**.

Use a long random token (for example, 32+
random characters from a password manager).
Rotate by changing the secret in the
Cloudflare dashboard, then updating the
connector's key. If the token leaks, the
worst case is someone reads or corrupts your
campaign data, not your account.

Cloudflare's Version URLs (one per uploaded
version, shown as preview links on PRs) run
with the same D1 database and secrets.
`wrangler.toml` sets `preview_urls = false`
so every deploy turns them off. That only
takes effect at deploy time, and versions
from before this check have no auth, so
also turn Version URLs off in the dashboard
before the first deploy with this setting.

## Transport

HTTP using the official MCP TypeScript SDK
(`@modelcontextprotocol/sdk`). The server
exposes the MCP endpoint at `/mcp` and a
health check at `/health`.

The SDK runs directly on the Cloudflare
Workers runtime. The server uses
`WebStandardStreamableHTTPServerTransport`,
which takes a Web-standard `Request` and
returns a Web-standard `Response` — the same
globals Workers exposes — with no
Node-specific dependencies and no shim. The
Express-paired
`StreamableHTTPServerTransport` is a separate
Node wrapper on top of this core and is
bypassed entirely.

One fresh `McpServer` + transport pair is
created per `/mcp` request (stateless mode,
`sessionIdGenerator: undefined`). The
transport's internal `_hasHandledRequest`
guard permanently blocks reuse, and Workers
has no cross-request in-memory state anyway,
so per-request construction is both required
and correct.

## Deployment

Cloudflare Workers + D1. Designed to be
deployed and managed entirely from a phone.

Deploy flow:

1. Create the repo on GitHub.
1. Build the code with Claude Code on the Web
   (or any environment of your choice).
1. In the Cloudflare dashboard: create a D1
   database, run `migrations/0001_init.sql`
   in its console, fill the real database
   name and id into `wrangler.toml`, create a
   Worker, and connect the GitHub repo for
   auto-deploy on push to main.
1. Set the `AUTH_TOKEN` secret in the
   Cloudflare dashboard (see Auth). `/mcp`
   answers 503 until it's set.
1. Add the Worker's `/mcp` URL as a custom
   MCP connector in Claude's settings.

No `wrangler` CLI required from your local
machine. Cloudflare's GitHub integration
deploys on push. A `wrangler.toml` is
included for those who do want to deploy from
a local terminal.

Common first-deploy failures: the D1 binding
name in `wrangler.toml` not matching `env.DB`
in the code; forgetting to run the migration
(the Worker deploys fine but the first tool
call fails because the tables do not exist);
a D1 binding misconfiguration. The deploy
logs name the cause.

## Connecting from Claude

Once deployed:

1. Open Claude's connector settings → add a
   custom connector → enter the Worker's
   `/mcp` URL. For the sign-in method, pick
   **API key**, paste the `AUTH_TOKEN`
   value, and send it as **Authorization:
   Bearer**.
1. In a new conversation, enable the
   connector, then talk to Claude.

**Resuming a campaign**, paste something
like:

> Use the adventure-tracker MCP server. Load
> the campaign called `<name>`, then act as
> my DM and pick up where we left off. Roll
> real dice with the roll tool and keep my
> state updated as we play.

**Starting a new campaign**, paste something
like:

> Use the adventure-tracker MCP server.
> Create a new campaign for `<character
> concept and vibe>`. Generate a thorough
> starting state per the campaign_create tool
> description, then open the scene and let me
> make the first choice. Use the roll tool
> for all dice and keep my state updated as
> we go.

Claude reads the state shape and the recent
log on load and continues from there. For
guidance on running a good session, see
[PLAYING.md](./PLAYING.md).

## Project layout

```
adventure-tracker/
  src/
    index.ts            # Worker entry point, request routing, per-request transport
    mcp.ts              # MCP server, tool definitions (descriptions are runtime UX)
    state.ts            # patch application logic (atomic; the bug-prone core)
    storage.ts          # D1 layer
    dice.ts             # dice expression parser and roller (crypto RNG)
    auth.ts             # bearer token check (currently unused; kept for OAuth pass)
  test/
    state.test.ts       # patch operator semantics, atomicity, false-gate cases
    dice.test.ts        # dice parser edge cases (1d1 overflow, kh > pool, malformed)
    storage.test.ts     # round-trip persistence (against D1 local)
  migrations/
    0001_init.sql       # initial D1 schema
  worker-configuration.d.ts   # hand-written Env interface
  wrangler.toml
  package.json          # has "type": "module" (required by vitest-pool-workers)
  tsconfig.json
  vitest.config.ts      # uses the cloudflareTest() Vite plugin
  .github/workflows/
    test.yml            # run vitest on PRs and pushes to main
  README.md
  PLAYING.md            # play discipline for the DM (the model)
```

## Tech stack

- TypeScript (strict mode)
- Cloudflare Workers runtime
- Cloudflare D1 (SQLite at the edge)
- `@modelcontextprotocol/sdk` (v1, used
  directly on Workers)
- Vitest with
  `@cloudflare/vitest-pool-workers`
  (Miniflare) for tests
- Biome for formatting and linting

No web framework. Workers' `fetch` handler
and the MCP SDK are enough.

## Non-goals

- Multi-user support
- Web UI for browsing campaigns
- Combat resolution or rules adjudication
  beyond rolling dice — the model handles all
  of this
- Streaming responses
- Schema validation or migration tooling for
  the JSON state — it's untyped on purpose
- Local development requirements beyond a
  browser and a phone

## Status

v1 is live. The full tool surface above is
implemented, deployed to Cloudflare Workers,
connected to Claude, and running multiple
campaigns end-to-end from a phone. Honest
server-side dice, patch-based state,
per-conversation play with durable
cross-conversation persistence — all working.
