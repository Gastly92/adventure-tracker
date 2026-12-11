// An Op is any single-key object whose key starts with "$".
// All validation is done at runtime in applyOp — the type is structural,
// not a discriminated union, because isOp is intentionally loose (unknown ops
// reach the fallthrough throw rather than being rejected at the type level).
type Op = Record<string, unknown>;

function isOp(value: unknown): value is Op {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const keys = Object.keys(value as object);
  return keys.length === 1 && keys[0].startsWith("$");
}

function applyOp(parent: Record<string, unknown>, key: string, op: Op, path: string): void {
  if ("$set" in op) {
    parent[key] = op["$set"];
    return;
  }

  if ("$unset" in op) {
    delete parent[key];
    return;
  }

  if ("$inc" in op) {
    const delta = op["$inc"];
    if (typeof delta !== "number") throw new Error(`$inc at ${path}: delta must be a number`);
    // Strict: the field must already exist as a number. Missing, null, or
    // wrong type all throw — silent default-to-zero would mask state model bugs.
    const current = parent[key];
    if (typeof current !== "number") {
      throw new Error(
        `$inc at ${path}: current value must be a number (got ${current === undefined ? "missing" : typeof current})`,
      );
    }
    parent[key] = current + delta;
    return;
  }

  if ("$push" in op) {
    const current = parent[key] ?? [];
    if (!Array.isArray(current)) throw new Error(`$push at ${path}: target is not an array`);
    const vals = Array.isArray(op["$push"]) ? op["$push"] : [op["$push"]];
    parent[key] = [...current, ...vals];
    return;
  }

  if ("$pull" in op) {
    const current = parent[key];
    if (current === undefined) return;
    if (!Array.isArray(current)) throw new Error(`$pull at ${path}: target is not an array`);
    // Uses === equality. Only works reliably for primitives (strings, numbers,
    // booleans). Object or array values are compared by reference, not structure.
    const target = op["$pull"];
    parent[key] = current.filter((item) => item !== target);
    return;
  }

  const opName = Object.keys(op)[0];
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
      const cur = state[key];
      if (cur === undefined) {
        // Key absent — create an empty intermediate object.
        state[key] = {};
      } else if (typeof cur !== "object" || cur === null || Array.isArray(cur)) {
        // Key present but not a plain object — descending would silently destroy
        // data. Throw so the patch is rejected and the original is unchanged.
        throw new Error(
          `Cannot descend into ${keyPath}: expected plain object, got ${Array.isArray(cur) ? "array" : cur === null ? "null" : typeof cur}`,
        );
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
