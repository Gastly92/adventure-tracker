export interface DiceResult {
  expression: string;
  rolls: number[];
  modifier: number;
  total: number;
  label?: string;
}

// NdM, optional kh/kl keep selector, optional +/- modifier
const DICE_RE = /^(\d+)d(\d+)(?:(kh|kl)(\d+))?([+-]\d+)?$/i;

function randomInt(max: number): number {
  // Rejection sampling to avoid modulo bias.
  // Must use Math.floor (not >>> 0) — the >>> operator truncates to 32 bits,
  // so (0x100000000 / 1) >>> 0 === 0, causing an infinite loop for max=1.
  const cap = Math.floor(0x100000000 / max) * max;
  const buf = new Uint32Array(1);
  let v: number;
  do {
    crypto.getRandomValues(buf);
    v = buf[0];
  } while (v >= cap);
  return (v % max) + 1;
}

export function roll(expression: string, label?: string): DiceResult {
  const m = DICE_RE.exec(expression.replace(/\s/g, ""));
  if (!m) throw new Error(`Invalid dice expression: "${expression}"`);

  const count = parseInt(m[1], 10);
  const sides = parseInt(m[2], 10);
  const keepMode = m[3]?.toLowerCase() as "kh" | "kl" | undefined;
  const keepN = m[4] !== undefined ? parseInt(m[4], 10) : undefined;
  const modifier = m[5] !== undefined ? parseInt(m[5], 10) : 0;

  if (count < 1) throw new Error(`Dice count must be at least 1, got ${count}`);
  if (sides < 1) throw new Error(`Sides must be at least 1, got ${sides}`);

  const rolls: number[] = [];
  for (let i = 0; i < count; i++) {
    rolls.push(randomInt(sides));
  }

  let keptSum: number;
  if (keepMode !== undefined && keepN !== undefined) {
    const k = Math.min(keepN, count);
    const sorted = [...rolls].sort((a, b) => (keepMode === "kh" ? b - a : a - b));
    keptSum = sorted.slice(0, k).reduce((s, v) => s + v, 0);
  } else {
    keptSum = rolls.reduce((s, v) => s + v, 0);
  }

  return {
    expression,
    rolls,
    modifier,
    total: keptSum + modifier,
    ...(label !== undefined && { label }),
  };
}
