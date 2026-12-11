export interface Campaign {
  id: string;
  name: string;
  state: unknown;
  created_at: string;
  updated_at: string;
}

export interface Entry {
  id: string;
  campaign_id: string;
  kind: "log" | "note";
  content: unknown;
  created_at: string;
}

function now(): string {
  return new Date().toISOString();
}

export class Storage {
  constructor(private db: D1Database) {}

  async createCampaign(id: string, name: string, state: unknown): Promise<Campaign> {
    const ts = now();
    await this.db
      .prepare(
        "INSERT INTO campaigns (id, name, state_json, created_at, updated_at) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(id, name, JSON.stringify(state), ts, ts)
      .run();
    return { id, name, state, created_at: ts, updated_at: ts };
  }

  async getCampaign(idOrName: string): Promise<Campaign | null> {
    const row = await this.db
      .prepare(
        "SELECT id, name, state_json, created_at, updated_at FROM campaigns WHERE id = ? OR name = ? ORDER BY updated_at DESC LIMIT 1",
      )
      .bind(idOrName, idOrName)
      .first<{
        id: string;
        name: string;
        state_json: string;
        created_at: string;
        updated_at: string;
      }>();
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      state: JSON.parse(row.state_json),
      created_at: row.created_at,
      updated_at: row.updated_at,
    };
  }

  async listCampaigns(): Promise<Pick<Campaign, "id" | "name" | "updated_at">[]> {
    const { results } = await this.db
      .prepare("SELECT id, name, updated_at FROM campaigns ORDER BY updated_at DESC")
      .all<{ id: string; name: string; updated_at: string }>();
    return results;
  }

  async updateCampaignState(id: string, state: unknown): Promise<Campaign> {
    const ts = now();
    const result = await this.db
      .prepare(
        "UPDATE campaigns SET state_json = ?, updated_at = ? WHERE id = ? RETURNING id, name, created_at",
      )
      .bind(JSON.stringify(state), ts, id)
      .first<{ id: string; name: string; created_at: string }>();
    if (!result) throw new Error(`Campaign not found: ${id}`);
    return {
      id: result.id,
      name: result.name,
      state,
      created_at: result.created_at,
      updated_at: ts,
    };
  }

  async deleteCampaign(id: string): Promise<void> {
    await this.db.prepare("DELETE FROM campaigns WHERE id = ?").bind(id).run();
  }

  async appendEntry(campaignId: string, kind: "log" | "note", content: unknown): Promise<void> {
    const id = crypto.randomUUID();
    const ts = now();
    await this.db
      .prepare(
        "INSERT INTO entries (id, campaign_id, kind, content_json, created_at) VALUES (?, ?, ?, ?, ?)",
      )
      .bind(id, campaignId, kind, JSON.stringify(content), ts)
      .run();
  }

  async getEntries(campaignId: string, kind: "log" | "note", limit = 20): Promise<Entry[]> {
    const { results } = await this.db
      .prepare(
        "SELECT id, campaign_id, kind, content_json, created_at FROM entries WHERE campaign_id = ? AND kind = ? ORDER BY created_at DESC LIMIT ?",
      )
      .bind(campaignId, kind, limit)
      .all<{
        id: string;
        campaign_id: string;
        kind: string;
        content_json: string;
        created_at: string;
      }>();
    return results.map((r) => ({
      id: r.id,
      campaign_id: r.campaign_id,
      kind: r.kind as "log" | "note",
      content: JSON.parse(r.content_json),
      created_at: r.created_at,
    }));
  }

  async searchNotes(campaignId: string, query: string): Promise<Entry[]> {
    const { results } = await this.db
      .prepare(
        "SELECT id, campaign_id, kind, content_json, created_at FROM entries WHERE campaign_id = ? AND kind = 'note' AND content_json LIKE ? ORDER BY created_at DESC",
      )
      .bind(campaignId, `%${query}%`)
      .all<{
        id: string;
        campaign_id: string;
        kind: string;
        content_json: string;
        created_at: string;
      }>();
    return results.map((r) => ({
      id: r.id,
      campaign_id: r.campaign_id,
      kind: r.kind as "log" | "note",
      content: JSON.parse(r.content_json),
      created_at: r.created_at,
    }));
  }
}
