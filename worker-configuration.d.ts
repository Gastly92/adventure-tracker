// Hand-written; equivalent to what `wrangler types` would generate.
interface Env {
  DB: D1Database;
  AUTH_TOKEN: string;
}

// Augment Cloudflare.Env so cloudflare:test's `env` is also typed.
declare namespace Cloudflare {
  interface Env {
    DB: D1Database;
    AUTH_TOKEN: string;
  }
}
