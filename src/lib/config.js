function clampInt(v, { min, max, fallback }) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, Math.floor(n)));
}

function clampNum(v, { min, max, fallback }) {
  const n = Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}

const DEFAULT_POLL_MS = 30000;

export const cfg = {
  TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
  MONGODB_URI: process.env.MONGODB_URI || "",

  // Optional
  PAIR_POLL_INTERVAL_MS: clampInt(process.env.PAIR_POLL_INTERVAL_MS, {
    min: 15000,
    max: 60000,
    fallback: DEFAULT_POLL_MS,
  }),
  DEXSCREENER_BASE_URL: (process.env.DEXSCREENER_BASE_URL || "https://dexscreener.com").replace(/\/+$/, ""),

  // Raydium source is optional; we provide a safe default.
  // If a user sets RAYDIUM_SOURCE, it must be a full https URL.
  RAYDIUM_SOURCE: (process.env.RAYDIUM_SOURCE || "https://api.raydium.io").replace(/\/+$/, ""),

  // Optional secondary source
  CLANKER_SOURCE_ENDPOINT: (process.env.CLANKER_SOURCE_ENDPOINT || "").replace(/\/+$/, ""),

  // Safety knobs
  SOURCE_HTTP_TIMEOUT_MS: clampInt(process.env.SOURCE_HTTP_TIMEOUT_MS, {
    min: 3000,
    max: 30000,
    fallback: 15000,
  }),
  SOURCE_MAX_ITEMS: clampInt(process.env.SOURCE_MAX_ITEMS, {
    min: 20,
    max: 500,
    fallback: 200,
  }),
  MIN_LIQUIDITY_DEFAULT: clampNum(process.env.MIN_LIQUIDITY_DEFAULT, {
    min: 0,
    max: 1e12,
    fallback: 0,
  }),
};
