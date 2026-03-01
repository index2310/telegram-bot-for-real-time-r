import { cfg } from "../../lib/config.js";
import { safeErr } from "../../lib/safeErr.js";

function withTimeout(ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return { ctrl, clear: () => clearTimeout(t) };
}

function pickB64Key(obj) {
  return obj?.b64_json || obj?.base64 || obj?.b64 || "";
}

function stablePairId({ source, poolAddress, baseMint, quoteMint }) {
  if (poolAddress) return source + ":" + String(poolAddress);
  if (baseMint && quoteMint) return source + ":" + String(baseMint) + ":" + String(quoteMint);
  return source + ":unknown:" + Math.random().toString(16).slice(2);
}

export async function fetchRaydiumPairs() {
  const base = cfg.RAYDIUM_SOURCE;

  // Best-effort, low-risk default: try Raydium public "main pairs" list endpoint.
  // If it changes, the bot will log failures and /status will show them.
  const url = base + "/v2/main/pairs";

  const { ctrl, clear } = withTimeout(cfg.SOURCE_HTTP_TIMEOUT_MS);
  const t0 = Date.now();

  try {
    const r = await fetch(url, { signal: ctrl.signal, headers: { "User-Agent": "RaydiumPairAlertsBot/1.0" } });
    if (!r.ok) {
      const text = await r.text();
      throw new Error("RAYDIUM_HTTP_" + r.status + ": " + text.slice(0, 200));
    }

    const json = await r.json();

    // Raydium's response shape can vary; normalize conservatively.
    // Expected: array of pairs or object { data: [...] }
    const arr = Array.isArray(json) ? json : (Array.isArray(json?.data) ? json.data : []);

    const out = [];
    const now = new Date();

    for (const it of arr.slice(0, cfg.SOURCE_MAX_ITEMS)) {
      const poolAddress = it?.ammId || it?.id || it?.poolId || it?.pairAddress || it?.address || "";
      const baseMint = it?.baseMint || it?.baseMintAddress || it?.base_mint || it?.base?.mint || "";
      const quoteMint = it?.quoteMint || it?.quoteMintAddress || it?.quote_mint || it?.quote?.mint || "";

      const baseSymbol = it?.baseSymbol || it?.base_symbol || it?.base?.symbol || "";
      const quoteSymbol = it?.quoteSymbol || it?.quote_symbol || it?.quote?.symbol || "";

      const baseName = it?.baseName || it?.base_name || it?.base?.name || "";
      const quoteName = it?.quoteName || it?.quote_name || it?.quote?.name || "";

      const liquidityUsd = it?.liquidity || it?.liquidityUsd || it?.tvl || it?.tvlUsd || null;
      const priceUsd = it?.price || it?.priceUsd || null;

      // Some endpoints include timestamps; if not, omit.
      const createdAt = it?.createdAt || it?.created_at || it?.openTime || it?.open_time || null;

      const pair = {
        source: "raydium",
        pairId: stablePairId({ source: "raydium", poolAddress, baseMint, quoteMint }),
        detectedAt: now,
        createdAt: createdAt ? new Date(createdAt) : null,
        poolAddress: poolAddress || "",
        baseMint: baseMint || "",
        quoteMint: quoteMint || "",
        baseSymbol: baseSymbol || "",
        quoteSymbol: quoteSymbol || "",
        baseName: baseName || "",
        quoteName: quoteName || "",
        liquidityUsd: typeof liquidityUsd === "number" ? liquidityUsd : Number(liquidityUsd),
        priceUsd: typeof priceUsd === "number" ? priceUsd : (priceUsd != null ? Number(priceUsd) : null),
      };

      out.push(pair);
    }

    const ms = Date.now() - t0;
    console.log("[raydium] fetch ok", { ms, count: out.length });

    return out;
  } catch (e) {
    console.error("[raydium] fetch failed", { err: safeErr(e) });
    throw e;
  } finally {
    clear();
  }
}
