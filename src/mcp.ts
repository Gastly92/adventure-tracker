import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { roll as rollDice } from "./dice.js";
import { applyPatch } from "./state.js";
import { Storage } from "./storage.js";

const LOG_TAIL_MAX = 500;

// Throws "Path not found: <path>" if any segment is missing or if an
// intermediate node is not a plain object. Explicit null values are returned
// cleanly; only undefined (key absent) triggers the error.
function getAtPath(state: unknown, path: string): unknown {
  const parts = path.split(".").filter(Boolean);
  let cur: unknown = state;
  for (const part of parts) {
    if (typeof cur !== "object" || cur === null) {
      throw new Error(`Path not found: ${path}`);
    }
    cur = (cur as Record<string, unknown>)[part];
    if (cur === undefined) throw new Error(`Path not found: ${path}`);
  }
  return cur;
}

function text(value: unknown): { content: [{ type: "text"; text: string }] } {
  return { content: [{ type: "text", text: JSON.stringify(value, null, 2) }] };
}

function err(message: string): { content: [{ type: "text"; text: string }]; isError: true } {
  return { content: [{ type: "text", text: message }], isError: true };
}

const campaignParam = z.string().describe("Campaign UUID or exact campaign name.");

export function createMcpServer(env: Env): McpServer {
  const server = new McpServer({ name: "one-very-last-story", version: "0.1.0" });
  const storage = new Storage(env.DB);

  // ── campaign_create ───────────────────────────────────────────────────────

  server.tool(
    "campaign_create",
    `Create a new campaign and return its ID, name, and initial state.

The initial_state argument is optional. When provided it becomes the campaign's
starting state verbatim. When omitted the server stores an empty object and the
model should populate state immediately with a thorough starting snapshot.

A thorough starting state is the single most important thing you can do at
campaign creation time. A character is more than HP and gold — capture the full
lived kit. Be generous with inventory detail: undergarments, every small
possession, the half-empty waterskin, the bone bead on a wrist cord. Include
companions, known NPCs with their dispositions and locations, active quest
threads, and any world facts the model will need to recall later. Depth here
pays off in immersion and continuity for the rest of the campaign.`,
    {
      name: z
        .string()
        .describe("Human-readable campaign name, unique is helpful but not required."),
      initial_state: z
        .record(z.string(), z.unknown())
        .optional()
        .describe("Starting state document. See tool description for content guidance."),
    },
    async ({ name, initial_state }) => {
      const id = crypto.randomUUID();
      const campaign = await storage.createCampaign(id, name, initial_state ?? {});
      return text({ campaign_id: campaign.id, name: campaign.name, state: campaign.state });
    },
  );

  // ── campaign_list ─────────────────────────────────────────────────────────

  server.tool(
    "campaign_list",
    "List all campaigns ordered by most-recently-updated first. Returns id, name, and updated_at for each.",
    {},
    async () => {
      const campaigns = await storage.listCampaigns();
      return text(
        campaigns.map((c) => ({ campaign_id: c.id, name: c.name, updated_at: c.updated_at })),
      );
    },
  );

  // ── campaign_load ─────────────────────────────────────────────────────────

  server.tool(
    "campaign_load",
    `Load a campaign by ID or name. Returns the full state document and the 20 most recent log entries.

Use this at the start of every session to restore context. The state document
encodes the current facts of the world; the recent log provides the narrative
thread from the last session.`,
    {
      campaign_id_or_name: campaignParam,
    },
    async ({ campaign_id_or_name }) => {
      const campaign = await storage.getCampaign(campaign_id_or_name);
      if (!campaign) return err(`Campaign not found: ${campaign_id_or_name}`);
      const log = await storage.getEntries(campaign.id, "log", 20);
      return text({
        campaign_id: campaign.id,
        name: campaign.name,
        state: campaign.state,
        recent_log: log.map((e) => ({ content: e.content, created_at: e.created_at })),
      });
    },
  );

  // ── campaign_delete ───────────────────────────────────────────────────────

  server.tool(
    "campaign_delete",
    "Permanently delete a campaign and all its log and note entries. Irreversible. Returns { ok, deleted } on success or an error if the campaign is not found.",
    {
      campaign_id_or_name: campaignParam,
    },
    async ({ campaign_id_or_name }) => {
      const campaign = await storage.getCampaign(campaign_id_or_name);
      if (!campaign) return err(`Campaign not found: ${campaign_id_or_name}`);
      await storage.deleteCampaign(campaign.id);
      return text({ ok: true, deleted: campaign.name });
    },
  );

  // ── state_get ─────────────────────────────────────────────────────────────

  server.tool(
    "state_get",
    `Read the campaign state, or a specific value within it.

With no path argument, returns the full state document.
With a dot-separated path (e.g. "character.hp.current"), returns the value at
that path. Useful for checking a single field without pulling the whole document.
Returns an error if the path does not exist; explicit null values are returned cleanly.`,
    {
      campaign_id_or_name: campaignParam,
      path: z
        .string()
        .optional()
        .describe('Dot-separated JSON path, e.g. "character.gold". Omit for the full state.'),
    },
    async ({ campaign_id_or_name, path }) => {
      const campaign = await storage.getCampaign(campaign_id_or_name);
      if (!campaign) return err(`Campaign not found: ${campaign_id_or_name}`);
      if (!path) return text(campaign.state);
      try {
        return text(getAtPath(campaign.state, path));
      } catch (e) {
        return err(e instanceof Error ? e.message : String(e));
      }
    },
  );

  // ── state_update ──────────────────────────────────────────────────────────

  server.tool(
    "state_update",
    `Apply a patch to the campaign state and return the new state.

A patch is a nested object where leaf values are operator objects:
  { "$set": value }   — replace
  { "$inc": number }  — add (use negative to subtract); field must already exist as a number — use $set for first-time writes
  { "$push": value }  — append to array (value or array of values); creates the array if absent
  { "$pull": value }  — remove matching items from array (primitive === equality only)
  { "$unset": true }  — delete the key

Operators are applied atomically: if any single operation fails, the entire
patch is rejected and the state is unchanged. Returns the new state on success
so the model never needs to call state_get after an update.

Example patch:
{
  "character": {
    "hp": { "$inc": -3 },
    "gold": { "$inc": 52 },
    "inventory": { "$push": "poisoned dagger" },
    "conditions": { "$pull": "prone" }
  },
  "npcs": { "Anneli": { "disposition": { "$set": "wary" } } }
}`,
    {
      campaign_id_or_name: campaignParam,
      patch: z.record(z.string(), z.unknown()).describe("Patch object with operator leaves."),
    },
    async ({ campaign_id_or_name, patch }) => {
      const campaign = await storage.getCampaign(campaign_id_or_name);
      if (!campaign) return err(`Campaign not found: ${campaign_id_or_name}`);
      let newState: unknown;
      try {
        newState = applyPatch(campaign.state, patch);
      } catch (e) {
        return err(`Patch rejected: ${e instanceof Error ? e.message : String(e)}`);
      }
      const updated = await storage.updateCampaignState(campaign.id, newState);
      return text(updated.state);
    },
  );

  // ── log_append ────────────────────────────────────────────────────────────

  server.tool(
    "log_append",
    `Append an entry to the campaign's chronological log.

The log is the narrative timeline — significant events, outcomes, discoveries.
Write log entries as past-tense facts: "Vex killed the gangplank guard with a
poisoned arrow." Keep them brief and factual so they are useful as a recap.`,
    {
      campaign_id_or_name: campaignParam,
      entry: z.string().describe("Log entry text."),
    },
    async ({ campaign_id_or_name, entry }) => {
      const campaign = await storage.getCampaign(campaign_id_or_name);
      if (!campaign) return err(`Campaign not found: ${campaign_id_or_name}`);
      await storage.appendEntry(campaign.id, "log", entry);
      return text({ ok: true });
    },
  );

  // ── log_tail ──────────────────────────────────────────────────────────────

  server.tool(
    "log_tail",
    `Return the N most recent log entries for a campaign, newest first. Default N is 20, maximum is ${LOG_TAIL_MAX}.`,
    {
      campaign_id_or_name: campaignParam,
      n: z
        .number()
        .int()
        .positive()
        .optional()
        .describe(`Number of entries to return. Defaults to 20, capped at ${LOG_TAIL_MAX}.`),
    },
    async ({ campaign_id_or_name, n }) => {
      const campaign = await storage.getCampaign(campaign_id_or_name);
      if (!campaign) return err(`Campaign not found: ${campaign_id_or_name}`);
      const limit = Math.min(n ?? 20, LOG_TAIL_MAX);
      const entries = await storage.getEntries(campaign.id, "log", limit);
      return text(entries.map((e) => ({ content: e.content, created_at: e.created_at })));
    },
  );

  // ── note_append ───────────────────────────────────────────────────────────

  server.tool(
    "note_append",
    `Append a freeform note to the campaign's note store.

Notes are model-managed memory for facts that don't fit the structured state —
suspicions, rumours, things to remember, relationship details. Unlike log
entries, notes are not in chronological order and are searchable by tag or
substring.`,
    {
      campaign_id_or_name: campaignParam,
      text: z.string().describe("Note content."),
      tags: z
        .array(z.string())
        .optional()
        .describe('Optional tags for later retrieval, e.g. ["npc", "anneli"].'),
    },
    async ({ campaign_id_or_name, text: noteText, tags }) => {
      const campaign = await storage.getCampaign(campaign_id_or_name);
      if (!campaign) return err(`Campaign not found: ${campaign_id_or_name}`);
      await storage.appendEntry(campaign.id, "note", { text: noteText, tags: tags ?? [] });
      return text({ ok: true });
    },
  );

  // ── note_search ───────────────────────────────────────────────────────────

  server.tool(
    "note_search",
    `Search the campaign's notes by substring. Matches against the full stored note document, including tags.

Returns all matching notes, newest first.`,
    {
      campaign_id_or_name: campaignParam,
      query: z.string().describe("Substring to search for in note text and tags."),
    },
    async ({ campaign_id_or_name, query }) => {
      const campaign = await storage.getCampaign(campaign_id_or_name);
      if (!campaign) return err(`Campaign not found: ${campaign_id_or_name}`);
      const notes = await storage.searchNotes(campaign.id, query);
      return text(notes.map((n) => ({ content: n.content, created_at: n.created_at })));
    },
  );

  // ── roll ──────────────────────────────────────────────────────────────────

  server.tool(
    "roll",
    `Roll dice using standard notation and return the result.

Supported expressions:
  1d20        — one twenty-sided die
  2d6+3       — two d6 plus a modifier
  4d6kh3      — four d6, keep highest three (ability score generation)
  2d20kh1     — advantage (roll two d20, keep the higher)
  2d20kl1     — disadvantage (roll two d20, keep the lower)

Returns the original expression, every individual roll, the modifier, and the
total. Rolls happen server-side via crypto.getRandomValues — results are real,
not narrated. Commit to a check and DC before calling this tool.`,
    {
      expression: z.string().describe('Dice expression, e.g. "2d6+3", "4d6kh3", "2d20kl1".'),
      label: z
        .string()
        .optional()
        .describe('Optional label for log clarity, e.g. "Stealth vs DC 15".'),
    },
    async ({ expression, label }) => {
      try {
        const result = rollDice(expression, label);
        return text(result);
      } catch (e) {
        return err(e instanceof Error ? e.message : String(e));
      }
    },
  );

  return server;
}
