type Op =
  | { $set: unknown }
  | { $inc: unknown }
  | { $push: unknown }
  | { $pull: unknown }
  | { $unset: unknown };

function isOp(value: unknown): value is Op {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const keys = Object.keys(value as object);
  return keys.length === 1 && keys[0].startsWith("$");
}

function applyOp(parent: Record<string, unknown>, key: string, op: Op, path: string): void {
  if ("$set" in op) {
    parent[key] = op.$set;
    return;
  }

  if ("$unset" in op) {
    delete parent[key];
    return;
  }

  if ("$inc" in op) {
    const delta = op.$inc;
    if (typeof delta !== "number") throw new Error(`$inc at ${path}: delta must be a number`);
    const current = parent[key] ?? 0;
    if (typeof current !== "number") throw new Error(`$inc at ${path}: current value is not a number`);
    parent[key] = current + delta;
    return;
  }

  if ("$push" in op) {
    const current = parent[key] ?? [];
    if (!Array.isArray(current)) throw new Error(`$push at ${path}: target is not an array`);
    const vals = Array.isArray(op.$push) ? op.$push : [op.$push];
    parent[key] = [...current, ...vals];
    return;
  }

  if ("$pull" in op) {
    const current = parent[key];
    if (current === undefined) return;
    if (!Array.isArray(current)) throw new Error(`$pull at ${path}: target is not an array`);
    const target = op.$pull;
    parent[key] = current.filter((item) => item !== target);
    return;
  }

  const op_ = op as Record<string, unknown>;
  const opName = Object.keys(op_)[0];
  throw new Error(`Unknown operator ${opName} at ${path}`);
}

function walk(state: Record<string, unknown>, patch: unknown, path: string): void {
  if (typeof patch !== "object" || patch === null || Array.isArray(patch)) {
    throw new Error(`Invalid patch at ${path || "root"}: must be a plain object`);
  }
  for (const [key, value] of Object.entries(patch as Record<string, unknown>)) {
    const keyPath = path ? `${path}.${key}` : key;
    if (isOp(value)) {
      applyOp(state, key, value, keyPath);
    } else {
      if (typeof state[key] !== "object" || state[key] === null || Array.isArray(state[key])) {
        state[key] = {};
      }
      walk(state[key] as Record<string, unknown>, value, keyPath);
    }
  }
}

export function applyPatch(state: unknown, patch: unknown): unknown {
  const clone: Record<string, unknown> = JSON.parse(JSON.stringify(state ?? {}));
  walk(clone, patch, "");
  return clone;
}
