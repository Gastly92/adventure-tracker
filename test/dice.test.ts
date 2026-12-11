import { describe, expect, it } from "vitest";
import { roll } from "../src/dice";

// ── Basic notation ─────────────────────────────────────────────────────────

describe("basic notation", () => {
  it("1d1 always returns 1", () => {
    for (let i = 0; i < 10; i++) {
      const r = roll("1d1");
      expect(r.rolls).toHaveLength(1);
      expect(r.rolls[0]).toBe(1);
      expect(r.total).toBe(1);
    }
  });

  it("1d6 produces a value in [1,6]", () => {
    const r = roll("1d6");
    expect(r.rolls).toHaveLength(1);
    expect(r.rolls[0]).toBeGreaterThanOrEqual(1);
    expect(r.rolls[0]).toBeLessThanOrEqual(6);
    expect(r.total).toBe(r.rolls[0]);
  });

  it("1d20 produces a value in [1,20]", () => {
    const r = roll("1d20");
    expect(r.rolls[0]).toBeGreaterThanOrEqual(1);
    expect(r.rolls[0]).toBeLessThanOrEqual(20);
  });

  it("2d6 produces exactly two rolls", () => {
    const r = roll("2d6");
    expect(r.rolls).toHaveLength(2);
    for (const v of r.rolls) {
      expect(v).toBeGreaterThanOrEqual(1);
      expect(v).toBeLessThanOrEqual(6);
    }
    expect(r.total).toBe(r.rolls[0] + r.rolls[1]);
  });

  it("100d6 produces exactly 100 rolls", () => {
    const r = roll("100d6");
    expect(r.rolls).toHaveLength(100);
    expect(r.total).toBe(r.rolls.reduce((s, v) => s + v, 0));
  });

  it("exposes the expression in the result", () => {
    const r = roll("2d6");
    expect(r.expression).toBe("2d6");
  });
});

// ── Modifiers ──────────────────────────────────────────────────────────────

describe("modifiers", () => {
  it("positive modifier is added to the total", () => {
    const r = roll("1d1+5");
    expect(r.total).toBe(6);
    expect(r.modifier).toBe(5);
  });

  it("negative modifier is subtracted from the total", () => {
    const r = roll("1d1-3");
    expect(r.total).toBe(-2);
    expect(r.modifier).toBe(-3);
  });

  it("2d6+3: total equals sum of rolls plus 3", () => {
    const r = roll("2d6+3");
    expect(r.total).toBe(r.rolls[0] + r.rolls[1] + 3);
    expect(r.modifier).toBe(3);
  });

  it("1d20+6: roll in [7,26]", () => {
    const r = roll("1d20+6");
    expect(r.total).toBeGreaterThanOrEqual(7);
    expect(r.total).toBeLessThanOrEqual(26);
  });
});

// ── Keep highest / keep lowest ─────────────────────────────────────────────

describe("keep highest (kh)", () => {
  it("4d6kh3: returns all 4 rolls, total is sum of top 3", () => {
    const r = roll("4d6kh3");
    expect(r.rolls).toHaveLength(4);
    const top3 = [...r.rolls].sort((a, b) => b - a).slice(0, 3);
    expect(r.total).toBe(top3.reduce((s, v) => s + v, 0));
  });

  it("2d20kh1 (advantage): returns both rolls, total is the higher", () => {
    const r = roll("2d20kh1");
    expect(r.rolls).toHaveLength(2);
    expect(r.total).toBe(Math.max(...r.rolls));
  });

  it("kh greater than the pool: all dice are kept", () => {
    const r = roll("2d6kh5");
    expect(r.rolls).toHaveLength(2);
    expect(r.total).toBe(r.rolls[0] + r.rolls[1]);
  });

  it("kh equal to the pool: all dice are kept", () => {
    const r = roll("3d6kh3");
    expect(r.total).toBe(r.rolls.reduce((s, v) => s + v, 0));
  });
});

describe("keep lowest (kl)", () => {
  it("2d20kl1 (disadvantage): total is the lower roll", () => {
    const r = roll("2d20kl1");
    expect(r.rolls).toHaveLength(2);
    expect(r.total).toBe(Math.min(...r.rolls));
  });

  it("kl greater than the pool: all dice are kept", () => {
    const r = roll("2d6kl5");
    expect(r.total).toBe(r.rolls[0] + r.rolls[1]);
  });
});

// ── Keep + modifier combined ───────────────────────────────────────────────

describe("keep + modifier", () => {
  it("4d6kh3+2: total is top 3 plus 2", () => {
    const r = roll("4d6kh3+2");
    const top3sum = [...r.rolls]
      .sort((a, b) => b - a)
      .slice(0, 3)
      .reduce((s, v) => s + v, 0);
    expect(r.total).toBe(top3sum + 2);
  });
});

// ── Label ──────────────────────────────────────────────────────────────────

describe("label", () => {
  it("label is included in the result when provided", () => {
    const r = roll("1d20", "Stealth vs DC 15");
    expect(r.label).toBe("Stealth vs DC 15");
  });

  it("label is absent when not provided", () => {
    const r = roll("1d20");
    expect(r.label).toBeUndefined();
  });
});

// ── Case insensitivity ─────────────────────────────────────────────────────

describe("case insensitivity", () => {
  it("KH is the same as kh", () => {
    const r = roll("2d20KH1");
    expect(r.total).toBe(Math.max(...r.rolls));
  });

  it("KL is the same as kl", () => {
    const r = roll("2d20KL1");
    expect(r.total).toBe(Math.min(...r.rolls));
  });
});

// ── Malformed expressions ──────────────────────────────────────────────────

describe("malformed expressions", () => {
  it("throws on empty string", () => {
    expect(() => roll("")).toThrow();
  });

  it("throws on missing die count", () => {
    expect(() => roll("d20")).toThrow();
  });

  it("throws on missing sides", () => {
    expect(() => roll("1d")).toThrow();
  });

  it("throws on zero dice", () => {
    expect(() => roll("0d6")).toThrow();
  });

  it("throws on zero sides", () => {
    expect(() => roll("1d0")).toThrow();
  });

  it("throws on plain text", () => {
    expect(() => roll("fireball")).toThrow();
  });

  it("throws on partial expression", () => {
    expect(() => roll("2d")).toThrow();
  });
});
