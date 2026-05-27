function timingSafeEqual(a: string, b: string): boolean {
  const enc = new TextEncoder();
  const aBytes = enc.encode(a);
  const bBytes = enc.encode(b);
  // Different lengths: still do a full comparison against a dummy to avoid
  // leaking length via timing, but return false unconditionally.
  const len = Math.max(aBytes.length, bBytes.length);
  const aPad = new Uint8Array(len);
  const bPad = new Uint8Array(len);
  aPad.set(aBytes);
  bPad.set(bBytes);
  let diff = aBytes.length ^ bBytes.length;
  for (let i = 0; i < len; i++) diff |= aPad[i] ^ bPad[i];
  return diff === 0;
}

export function checkAuth(request: Request, env: Pick<Env, "AUTH_TOKEN">): boolean {
  const header = request.headers.get("Authorization");
  if (!header?.startsWith("Bearer ")) return false;
  return timingSafeEqual(header.slice(7), env.AUTH_TOKEN);
}
