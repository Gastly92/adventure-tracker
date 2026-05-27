# adventure-tracker

An MCP server for running solo tabletop adventures inside a Claude conversation.

Adventure-tracker holds the durable state of your game — character sheet, inventory, gold, NPCs, quest threads, session log — so Claude doesn’t have to track it in context and you don’t have to copy-paste a character sheet between sessions. The model narrates and adjudicates; the server remembers and rolls.

Multi-campaign by design. Run as many parallel adventures as you want from one deployment. Start a new conversation, point Claude at the server, list your campaigns, load one, keep playing.

## Why this exists

Solo TTRPG-style play with a language model works well for a session or two, then drifts. The model loses track of gold totals, forgets which dagger you lost, quietly upgrades your inventory because the story flows better. Dice rolls are imagined rather than rolled. A new conversation starts with no memory of the last one.

Adventure-tracker fixes this by moving state and randomness out of the model and into a small persistent service Claude can call via tools. The model focuses on narration and adjudication. The server holds the ledger and rolls the dice.

## What it is

A small MCP server exposing a focused set of tools for campaign state management and dice rolling. Storage is Cloudflare D1 (SQLite at the edge). Transport is HTTP so it works from the Claude mobile app, the desktop app, and the web app without any local install. Auth is a single bearer token.

## Design principles

**Schema-light.** Each campaign is stored as a single JSON document. The server does not model “inventory items” or “status effects” or “spell slots” as separate tables. The shape of the state is the model’s responsibility, evolving turn by turn. The server only persists what it is given.

**Patch-based updates.** State mutations are expressed as patches with explicit operators (`$set`, `$inc`, `$push`, `$pull`, `$unset`), applied atomically. The model says what changed; the server applies it. No round trips to read-then-write.

**Return the new state.** Every mutation returns the updated state so the model never has to call get-after-set. Round-trip-minimizing is the whole point.

**Self-documenting through state shape.** No separate “rules” or “premise” fields. A new conversation loading a campaign reads the state’s structure and infers conventions from it. The narrative builds its own mechanics over time.

**Honest dice.** Rolls happen server-side via a real PRNG, with the expression and result both logged. The model commits to a check and DC before rolling. No fudging.

**One user, one secret.** Single bearer token. No accounts, no roles, no sharing.

## Tool surface

```
campaign_create(name, initial_state?) -> { campaign_id, name, state }
  Create a new campaign. Generate a thorough starting state. A character
  is more than HP and gold — capture the full lived kit. Be generous with
  inventory detail: undergarments, every small possession, the half-empty
  waterskin, the bone bead on a wrist cord. Depth here pays off in
  immersion for the rest of the campaign.

campaign_list() -> [{ campaign_id, name, updated_at }]
campaign_load(campaign_id_or_name) -> { campaign_id, name, state, recent_log }
campaign_delete(campaign_id) -> ok

state_get(campaign_id, path?) -> value at JSON path, or full state
state_update(campaign_id, patch) -> new state

log_append(campaign_id, entry) -> ok
log_tail(campaign_id, n?) -> recent entries (default 20)

note_append(campaign_id, text, tags?) -> ok
note_search(campaign_id, query) -> matching notes

roll(expression, label?) -> { expression, rolls, total, label? }
```

### Patch semantics

A patch is a nested object where leaf values are operator objects. Operators:

- `$set` — replace the value at the path
- `$inc` — add a number (negative to subtract); the field must already exist as a number
- `$push` — append to an array (single value or array of values); creates the array if absent
- `$pull` — remove matching values from an array using `===` equality; works for primitives (strings, numbers, booleans) only — object values are compared by reference, not structure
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

Patches apply atomically. If any operation fails, the whole patch is rejected and the state is unchanged.

### A worked example: starting state

This is what a thorough starting state looks like for a single-character campaign. The shape is illustrative, not prescriptive — every character will have their own.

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

The model can structure the state however suits the campaign — a noble’s sheet will look different from a sailor’s, a wizard’s different from a rogue’s. The point is texture and specificity, not a fixed schema.

### Dice expressions

The `roll` tool accepts standard dice notation:

- `1d20` — one twenty-sided die
- `2d6+3` — two six-sided dice plus three
- `1d20+6` — d20 with a modifier
- `4d6kh3` — four d6, keep highest three (ability score rolls)
- `2d20kh1` — advantage
- `2d20kl1` — disadvantage

Returns the expression, each individual roll, the total, and an optional caller-supplied label like `"Stealth vs DC 15"` for log clarity.

### Log vs notes

Two distinct streams, deliberately:

- **Log** is structured timeline entries — “Vex killed the gangplank guard with a poisoned arrow.” Append-only, chronological, used for session history and recap.
- **Notes** are freeform model-managed memory — facts the model needs to remember that don’t fit the structured state. “Anneli suspects Vex is still in Solrest.” Searchable by tag and substring.

## Storage

Cloudflare D1. Two tables:

- `campaigns(id, name, state_json, created_at, updated_at)`
- `entries(id, campaign_id, kind, content_json, created_at)` — holds both log and notes, distinguished by `kind`.

The whole state document is rewritten on each `state_update`. D1 handles concurrency. At expected scale (one user, mutations on the order of one per turn), this is trivially fast enough.

## Auth

Single bearer token stored as a Workers secret. Every request must include `Authorization: Bearer <token>`. No other auth.

Rotate by changing the secret and redeploying. If the token leaks, the worst case is someone reads or corrupts your campaign data, not your account.

## Transport

HTTP using the official MCP TypeScript SDK (`@modelcontextprotocol/sdk`). The server exposes the MCP endpoint at `/mcp`. Health check at `/health`.

If the SDK has Node-specific dependencies that don’t run on Workers, the fallback is a hand-rolled JSON-RPC over HTTP handler. The MCP protocol is small enough that this is a few hundred lines.

## Deployment

Cloudflare Workers + D1. Designed to be deployed and managed entirely from a phone.

Deploy flow:

1. Create the repo on GitHub.
1. Build the code with Claude Code on the Web (or any environment of your choice).
1. In the Cloudflare dashboard: create a D1 database, create a Worker, connect the GitHub repo for auto-deploy on push to main.
1. Set the `AUTH_TOKEN` secret in the Cloudflare dashboard.
1. Add the Worker URL as a custom MCP connector in Claude’s settings, using the token.

No `wrangler` CLI required from your local machine. Cloudflare’s GitHub integration deploys on push.

A `wrangler.toml` is included for users who *do* want to deploy from a local terminal.

## Connecting from Claude

Once deployed:

1. Open the Claude app → Settings → Connectors → Add custom MCP server.
1. Enter your Worker URL and the bearer token.
1. Start a conversation. Ask Claude to list your campaigns, or to create a new one.

The first message of a new session is typically: *“Use the adventure-tracker MCP server. List my campaigns and load `<name>`.”* Claude reads the state shape, the recent log, and picks up where the last session left off.

## Project layout

```
adventure-tracker/
  src/
    index.ts            # Worker entry point, request routing
    mcp.ts              # MCP server, tool definitions
    state.ts            # patch application logic
    storage.ts          # D1 layer
    dice.ts             # dice expression parser and roller
    auth.ts             # bearer token check
  test/
    state.test.ts       # patch operator semantics
    dice.test.ts        # dice parser edge cases
    storage.test.ts     # round-trip persistence (against D1 local)
  wrangler.toml
  package.json
  tsconfig.json
  .github/workflows/
    test.yml            # run vitest on PRs
  README.md
```

## Tech stack

- TypeScript
- Cloudflare Workers runtime
- Cloudflare D1 (SQLite at the edge)
- `@modelcontextprotocol/sdk`
- Vitest for tests
- Biome (or Prettier + ESLint) for formatting and linting

No web framework. Workers’ `fetch` handler and the MCP SDK are enough.

## Non-goals

- Multi-user support
- Web UI for browsing campaigns
- Combat resolution or rules adjudication beyond rolling dice — the model handles all of this
- Streaming responses
- Schema validation or migration tooling for the JSON state — it’s untyped on purpose
- Local development requirements beyond a browser and a phone

## Status

Work in progress. v1 target: the tool surface above, deployed to Cloudflare Workers, connected to Claude, running a test campaign end-to-end from a phone.