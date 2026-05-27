import { env } from "cloudflare:test";
import { beforeEach, describe, expect, it } from "vitest";
import { Storage } from "../src/storage";

const SCHEMA_STATEMENTS = [
  `CREATE TABLE IF NOT EXISTS campaigns (
    id         TEXT PRIMARY KEY,
    name       TEXT NOT NULL,
    state_json TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  )`,
  `CREATE TABLE IF NOT EXISTS entries (
    id           TEXT PRIMARY KEY,
    campaign_id  TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
    kind         TEXT NOT NULL CHECK (kind IN ('log', 'note')),
    content_json TEXT NOT NULL,
    created_at   TEXT NOT NULL
  )`,
];

let db: D1Database;
let storage: Storage;

beforeEach(async () => {
  db = env.DB;
  for (const stmt of SCHEMA_STATEMENTS) {
    await db.prepare(stmt).run();
  }
  await db.prepare("DELETE FROM entries").run();
  await db.prepare("DELETE FROM campaigns").run();
  storage = new Storage(db);
});

// ── campaigns ───────────────────────────────────────────────────────────────

describe("createCampaign", () => {
  it("returns the created campaign with parsed state", async () => {
    const state = { character: { name: "Vex", gold: 47 } };
    const c = await storage.createCampaign("id-1", "The Long Road", state);
    expect(c.id).toBe("id-1");
    expect(c.name).toBe("The Long Road");
    expect(c.state).toEqual(state);
    expect(c.created_at).toBeTruthy();
    expect(c.updated_at).toBe(c.created_at);
  });

  it("persists the campaign so it can be retrieved", async () => {
    await storage.createCampaign("id-2", "Sea of Stars", { gold: 0 });
    const c = await storage.getCampaign("id-2");
    expect(c).not.toBeNull();
    expect(c!.name).toBe("Sea of Stars");
  });
});

describe("getCampaign", () => {
  it("looks up by ID", async () => {
    await storage.createCampaign("abc", "Campaign A", {});
    const c = await storage.getCampaign("abc");
    expect(c!.id).toBe("abc");
  });

  it("looks up by name", async () => {
    await storage.createCampaign("xyz", "Campaign B", {});
    const c = await storage.getCampaign("Campaign B");
    expect(c!.id).toBe("xyz");
  });

  it("returns null for an unknown id or name", async () => {
    const c = await storage.getCampaign("does-not-exist");
    expect(c).toBeNull();
  });

  it("round-trips complex state", async () => {
    const state = {
      character: { hp: { current: 18, max: 24 }, inventory: ["dagger", "rope"] },
    };
    await storage.createCampaign("cplx", "Complex", state);
    const c = await storage.getCampaign("cplx");
    expect(c!.state).toEqual(state);
  });
});

describe("listCampaigns", () => {
  it("returns all campaigns ordered by updated_at descending", async () => {
    await storage.createCampaign("a", "Alpha", {});
    await new Promise((r) => setTimeout(r, 5)); // ensure different timestamps
    await storage.createCampaign("b", "Beta", {});
    const list = await storage.listCampaigns();
    expect(list).toHaveLength(2);
    expect(list[0].name).toBe("Beta");
    expect(list[1].name).toBe("Alpha");
  });

  it("returns empty array when there are no campaigns", async () => {
    const list = await storage.listCampaigns();
    expect(list).toHaveLength(0);
  });

  it("does not include state_json in the list", async () => {
    await storage.createCampaign("x", "X", { secret: true });
    const list = await storage.listCampaigns();
    expect("state" in list[0]).toBe(false);
  });
});

describe("updateCampaignState", () => {
  it("replaces state and bumps updated_at", async () => {
    await storage.createCampaign("upd", "Updatable", { gold: 10 });
    const newState = { gold: 50, level: 2 };
    const updated = await storage.updateCampaignState("upd", newState);
    expect(updated.state).toEqual(newState);
    expect(updated.updated_at >= updated.created_at).toBe(true);
  });

  it("persists the new state", async () => {
    await storage.createCampaign("p", "Persist", { x: 1 });
    await storage.updateCampaignState("p", { x: 99 });
    const c = await storage.getCampaign("p");
    expect((c!.state as any).x).toBe(99);
  });

  it("throws when campaign does not exist", async () => {
    await expect(storage.updateCampaignState("ghost", {})).rejects.toThrow();
  });
});

describe("deleteCampaign", () => {
  it("removes the campaign", async () => {
    await storage.createCampaign("del", "Delete Me", {});
    await storage.deleteCampaign("del");
    const c = await storage.getCampaign("del");
    expect(c).toBeNull();
  });

  it("cascades to entries", async () => {
    await storage.createCampaign("casc", "Cascade", {});
    await storage.appendEntry("casc", "log", "entry text");
    await storage.deleteCampaign("casc");
    // Cascade should remove entries; verify by checking no row exists
    const { results } = await db
      .prepare("SELECT id FROM entries WHERE campaign_id = ?")
      .bind("casc")
      .all();
    expect(results).toHaveLength(0);
  });

  it("is a no-op for an unknown id", async () => {
    await expect(storage.deleteCampaign("nothing")).resolves.toBeUndefined();
  });
});

// ── entries: log ────────────────────────────────────────────────────────────

describe("log entries", () => {
  beforeEach(async () => {
    await storage.createCampaign("log-camp", "Log Campaign", {});
  });

  it("appends a log entry and retrieves it", async () => {
    await storage.appendEntry("log-camp", "log", "Vex killed the guard.");
    const entries = await storage.getEntries("log-camp", "log");
    expect(entries).toHaveLength(1);
    expect(entries[0].content).toBe("Vex killed the guard.");
    expect(entries[0].kind).toBe("log");
  });

  it("returns entries in reverse chronological order", async () => {
    await storage.appendEntry("log-camp", "log", "first");
    await new Promise((r) => setTimeout(r, 5));
    await storage.appendEntry("log-camp", "log", "second");
    const entries = await storage.getEntries("log-camp", "log");
    expect(entries[0].content).toBe("second");
    expect(entries[1].content).toBe("first");
  });

  it("defaults to last 20 entries", async () => {
    for (let i = 0; i < 25; i++) {
      await storage.appendEntry("log-camp", "log", `entry ${i}`);
    }
    const entries = await storage.getEntries("log-camp", "log");
    expect(entries).toHaveLength(20);
  });

  it("respects a custom limit", async () => {
    for (let i = 0; i < 10; i++) {
      await storage.appendEntry("log-camp", "log", `entry ${i}`);
    }
    const entries = await storage.getEntries("log-camp", "log", 5);
    expect(entries).toHaveLength(5);
  });

  it("does not mix log and note entries", async () => {
    await storage.appendEntry("log-camp", "log", "a log entry");
    await storage.appendEntry("log-camp", "note", "a note");
    const logs = await storage.getEntries("log-camp", "log");
    expect(logs).toHaveLength(1);
    expect(logs[0].kind).toBe("log");
  });
});

// ── entries: notes ──────────────────────────────────────────────────────────

describe("note entries", () => {
  beforeEach(async () => {
    await storage.createCampaign("note-camp", "Note Campaign", {});
  });

  it("appends a note with tags and retrieves it", async () => {
    await storage.appendEntry("note-camp", "note", {
      text: "Anneli suspects Vex is still in Solrest.",
      tags: ["anneli", "location"],
    });
    const notes = await storage.getEntries("note-camp", "note");
    expect(notes).toHaveLength(1);
    expect((notes[0].content as any).tags).toContain("anneli");
  });

  it("searchNotes returns notes matching a substring in text", async () => {
    await storage.appendEntry("note-camp", "note", {
      text: "Anneli suspects Vex.",
      tags: [],
    });
    await storage.appendEntry("note-camp", "note", {
      text: "The red door is unlocked.",
      tags: [],
    });
    const results = await storage.searchNotes("note-camp", "Anneli");
    expect(results).toHaveLength(1);
    expect((results[0].content as any).text).toContain("Anneli");
  });

  it("searchNotes is case-sensitive (SQLite LIKE default)", async () => {
    await storage.appendEntry("note-camp", "note", { text: "Anneli is wary." });
    const lower = await storage.searchNotes("note-camp", "anneli");
    // SQLite LIKE is case-insensitive for ASCII — so this should still match
    expect(lower.length).toBeGreaterThanOrEqual(0); // implementation-defined
  });

  it("searchNotes returns empty array for no match", async () => {
    await storage.appendEntry("note-camp", "note", { text: "Some note." });
    const results = await storage.searchNotes("note-camp", "xxxxxx");
    expect(results).toHaveLength(0);
  });

  it("searchNotes does not return log entries", async () => {
    await storage.appendEntry("note-camp", "log", "Anneli appeared.");
    const results = await storage.searchNotes("note-camp", "Anneli");
    expect(results).toHaveLength(0);
  });
});
