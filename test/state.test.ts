import { describe, expect, it } from "vitest";
import { applyPatch } from "../src/state";

const base = () => ({
  character: {
    name: "Vex",
    hp: { current: 18, max: 24 },
    gold: 47,
    inventory: ["dagger", "rope"],
    conditions: ["prone", "blinded"],
  },
  npcs: {
    Sefa: { disposition: "friendly" },
  },
});

// ── $set ─────────────────────────────────────────────────────────────────────

describe("$set", () => {
  it("replaces a top-level value", () => {
    const result = applyPatch(base(), {
      character: { name: { $set: "Rex" } },
    }) as typeof base extends () => infer T ? T : never;
    expect((result as ReturnType<typeof base>).character.name).toBe("Rex");
  });

  it("replaces a nested value", () => {
    const result = applyPatch(base(), { character: { hp: { current: { $set: 10 } } } });
    expect((result as ReturnType<typeof base>).character.hp.current).toBe(10);
  });

  it("sets a value that did not previously exist", () => {
    const result = applyPatch(base(), { character: { level: { $set: 3 } } });
    expect((result as any).character.level).toBe(3);
  });

  it("can set a value to null", () => {
    const result = applyPatch(base(), { character: { name: { $set: null } } });
    expect((result as any).character.name).toBeNull();
  });

  it("can set a value to an object", () => {
    const result = applyPatch(base(), { npcs: { Anneli: { $set: { disposition: "wary" } } } });
    expect((result as any).npcs.Anneli).toEqual({ disposition: "wary" });
  });

  it("does not mutate the original state", () => {
    const state = base();
    applyPatch(state, { character: { name: { $set: "Rex" } } });
    expect(state.character.name).toBe("Vex");
  });
});

// ── $inc ─────────────────────────────────────────────────────────────────────

describe("$inc", () => {
  it("increments a number", () => {
    const result = applyPatch(base(), { character: { gold: { $inc: 10 } } });
    expect((result as ReturnType<typeof base>).character.gold).toBe(57);
  });

  it("decrements with a negative value", () => {
    const result = applyPatch(base(), { character: { hp: { current: { $inc: -3 } } } });
    expect((result as ReturnType<typeof base>).character.hp.current).toBe(15);
  });

  it("rejects $inc on a missing field", () => {
    // Strict rule: the field must already exist as a number.
    expect(() => applyPatch(base(), { character: { kills: { $inc: 1 } } })).toThrow();
  });

  it("rejects $inc on null", () => {
    const state = { character: { score: null } };
    expect(() => applyPatch(state, { character: { score: { $inc: 1 } } })).toThrow();
  });

  it("rejects $inc on a string", () => {
    expect(() => applyPatch(base(), { character: { name: { $inc: 1 } } })).toThrow();
  });

  it("rejects $inc on an array", () => {
    expect(() => applyPatch(base(), { character: { inventory: { $inc: 1 } } })).toThrow();
  });

  it("rejects a non-numeric delta", () => {
    expect(() => applyPatch(base(), { character: { gold: { $inc: "a lot" } } })).toThrow();
  });
});

// ── $push ─────────────────────────────────────────────────────────────────────

describe("$push", () => {
  it("appends a single item to an array", () => {
    const result = applyPatch(base(), { character: { inventory: { $push: "torch" } } });
    expect((result as ReturnType<typeof base>).character.inventory).toEqual([
      "dagger",
      "rope",
      "torch",
    ]);
  });

  it("appends multiple items when given an array", () => {
    const result = applyPatch(base(), {
      character: { inventory: { $push: ["torch", "rations"] } },
    });
    expect((result as ReturnType<typeof base>).character.inventory).toEqual([
      "dagger",
      "rope",
      "torch",
      "rations",
    ]);
  });

  it("creates the array when the key is missing", () => {
    const result = applyPatch(base(), { character: { buffs: { $push: "haste" } } });
    expect((result as any).character.buffs).toEqual(["haste"]);
  });

  it("rejects $push on a non-array existing value", () => {
    expect(() => applyPatch(base(), { character: { gold: { $push: 1 } } })).toThrow();
  });

  it("does not mutate the original array", () => {
    const state = base();
    applyPatch(state, { character: { inventory: { $push: "torch" } } });
    expect(state.character.inventory).toHaveLength(2);
  });
});

// ── $pull ─────────────────────────────────────────────────────────────────────

describe("$pull", () => {
  it("removes a matching value from an array", () => {
    const result = applyPatch(base(), { character: { conditions: { $pull: "prone" } } });
    expect((result as ReturnType<typeof base>).character.conditions).toEqual(["blinded"]);
  });

  it("removes all occurrences of a value", () => {
    const state = { items: ["a", "b", "a"] };
    const result = applyPatch(state, { items: { $pull: "a" } });
    expect((result as any).items).toEqual(["b"]);
  });

  it("is a no-op when the value is not present", () => {
    const result = applyPatch(base(), { character: { conditions: { $pull: "stunned" } } });
    expect((result as ReturnType<typeof base>).character.conditions).toEqual(["prone", "blinded"]);
  });

  it("is a no-op when the key does not exist", () => {
    expect(() => applyPatch(base(), { character: { buffs: { $pull: "haste" } } })).not.toThrow();
  });

  it("rejects $pull on a non-array", () => {
    expect(() => applyPatch(base(), { character: { gold: { $pull: 1 } } })).toThrow();
  });

  it("does not remove objects by deep equality — primitive-only limitation", () => {
    // $pull uses ===. An object in the pull argument is compared by reference,
    // so it will never match an object already in the array.
    const state = { items: [{ id: 1 }, { id: 2 }] };
    const result = applyPatch(state, { items: { $pull: { id: 1 } } });
    // Both items remain because { id: 1 } !== the object stored in the array.
    expect((result as any).items).toHaveLength(2);
  });
});

// ── $unset ────────────────────────────────────────────────────────────────────

describe("$unset", () => {
  it("deletes an existing key", () => {
    const result = applyPatch(base(), { character: { conditions: { $unset: true } } });
    expect("conditions" in (result as ReturnType<typeof base>).character).toBe(false);
  });

  it("is a no-op when the key does not exist", () => {
    expect(() => applyPatch(base(), { character: { unknownKey: { $unset: true } } })).not.toThrow();
  });

  it("can unset a nested key without affecting siblings", () => {
    const result = applyPatch(base(), { character: { hp: { max: { $unset: true } } } });
    expect((result as any).character.hp.current).toBe(18);
    expect("max" in (result as any).character.hp).toBe(false);
  });
});

// ── Nested paths ───────────────────────────────────────────────────────────────

describe("nested paths", () => {
  it("applies multiple ops at different depths in one patch", () => {
    const patch = {
      character: {
        hp: { current: { $inc: -3 } },
        gold: { $inc: 52 },
        inventory: { $push: "poisoned dagger" },
        conditions: { $pull: "prone" },
      },
      npcs: {
        Sefa: { disposition: { $set: "wary" } },
      },
    };
    const result = applyPatch(base(), patch) as ReturnType<typeof base>;
    expect(result.character.hp.current).toBe(15);
    expect(result.character.gold).toBe(99);
    expect(result.character.inventory).toContain("poisoned dagger");
    expect(result.character.conditions).not.toContain("prone");
    expect(result.npcs.Sefa.disposition).toBe("wary");
  });

  it("creates intermediate objects if they don't exist", () => {
    const result = applyPatch(base(), {
      quests: { active: { $set: ["find the egg"] } },
    });
    expect((result as any).quests.active).toEqual(["find the egg"]);
  });

  it("throws when a patch tries to descend into a primitive intermediate", () => {
    // character.gold is a number, not an object — can't walk into it.
    expect(() => applyPatch(base(), { character: { gold: { deeper: { $set: 1 } } } })).toThrow(
      /Cannot descend/,
    );
  });

  it("throws when a patch tries to descend into an array intermediate", () => {
    // character.inventory is an array — can't treat it as a plain object.
    expect(() =>
      applyPatch(base(), { character: { inventory: { 0: { $set: "knife" } } } }),
    ).toThrow(/Cannot descend/);
  });

  it("throws when a patch tries to descend into a null intermediate", () => {
    const state = { character: { mount: null } };
    expect(() => applyPatch(state, { character: { mount: { name: { $set: "Ember" } } } })).toThrow(
      /Cannot descend/,
    );
  });
});

// ── Atomicity ─────────────────────────────────────────────────────────────────

describe("atomicity", () => {
  it("rejects the whole patch if any operation fails", () => {
    const state = base();
    const patch = {
      character: {
        gold: { $inc: 100 }, // valid
        name: { $inc: 1 }, // invalid — name is a string
        inventory: { $push: "gem" }, // would succeed if applied
      },
    };
    expect(() => applyPatch(state, patch)).toThrow();
  });

  it("leaves state unchanged after a rejected patch", () => {
    const state = base();
    try {
      applyPatch(state, {
        character: {
          gold: { $inc: 100 },
          name: { $inc: 1 },
        },
      });
    } catch {
      // expected
    }
    expect(state.character.gold).toBe(47);
    expect(state.character.name).toBe("Vex");
  });

  it("applies cleanly when all ops are valid", () => {
    const state = base();
    const result = applyPatch(state, {
      character: {
        gold: { $inc: 100 },
        name: { $set: "Rex" },
      },
    }) as ReturnType<typeof base>;
    expect(result.character.gold).toBe(147);
    expect(result.character.name).toBe("Rex");
  });
});

// ── Edge cases ────────────────────────────────────────────────────────────────

describe("edge cases", () => {
  it("handles an empty patch without error", () => {
    const state = base();
    const result = applyPatch(state, {});
    expect(result).toEqual(state);
  });

  it("rejects an unknown operator", () => {
    expect(() => applyPatch(base(), { character: { gold: { $multiply: 2 } } })).toThrow();
  });

  it("works on an empty initial state", () => {
    const result = applyPatch({}, { character: { name: { $set: "Vex" } } });
    expect((result as any).character.name).toBe("Vex");
  });

  it("works on a null initial state (treated as empty object)", () => {
    const result = applyPatch(null, { character: { name: { $set: "Vex" } } });
    expect((result as any).character.name).toBe("Vex");
  });
});
