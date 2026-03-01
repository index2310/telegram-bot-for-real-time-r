import { cfg } from "../../lib/config.js";
import { safeErr } from "../../lib/safeErr.js";

function withTimeout(ms) {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), ms);
  return { ctrl, clear: () => clearTimeout(t) };
}

function stablePairId({ source, poolAddress, baseMint, quoteMint }) {
  if (poolAddress) return source + ":" + String(poolAddress);
  if (baseMint && quoteMint) return source + ":" + String(baseMint) + ":" + String(quoteMint);
  return source + ":unknown:" + Math.random().toString(16).slice(2);
}

export async function fetchClankerPairs() {
  if (!cfg.CLANKER_SOURCE_ENDPOINT) {
    return [];
  }

  const url = cfg.CLANKER_SOURCE_ENDPOINT;

  const { ctrl, clear } = withTimeout(cfg.SOURCE_HTTP_TIMEOUT_MS);
  const t0 = Date.now();

  try {
    const r = await fetch(url, {
      signal: ctrl.signal,
      headers: { "User-Agent": "RaydiumPairAlertsBot/1.0", Accept: "application/json" },
    });

    if (!r.ok) {
      const text = await r.text();
      throw new Error("CLANKER_HTTP_" + r.status + ": " + text.slice(0, 200));
    }

    const json = await r.json();

    // Expected: array, or { data: [...] }
    const arr = Array.isArray(json) ? json : (Array.isArray(json?.data) ? json.data : []);

    const out = [];
    const now = new Date();

    for (const it of arr.slice(0, cfg.SOURCE_MAX_ITEMS)) {
      const poolAddress = it?.poolAddress || it?.pool || it?.pairAddress || it?.address || it?.id || "";
      const baseMint = it?.baseMint || it?.base?.mint || it?.baseMintAddress || "";
      const quoteMint = it?.quoteMint || it?.quote?.mint || it?.quoteMintAddress || "";

      const baseSymbol = it?.baseSymbol || it?.base?.symbol || "";
      const quoteSymbol = it?.quoteSymbol || it?.quote?.symbol || "";

      const baseName = it?.baseName || it?.base?.name || "";
      const quoteName = it?.quoteName || it?.quote?.name || "";

      const liquidityUsd = it?.liquidityUsd ?? it?.liquidity ?? it?.tvlUsd ?? it?.tvl ?? null;
      const priceUsd = it?.priceUsd ?? it?.price ?? null;
      const createdAt = it?.createdAt || it?.listedAt || it?.timestamp || null;

      out.push({
        source: "clanker",
        pairId: stablePairId({ source: "clanker", poolAddress, baseMint, quoteMint }),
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
      });
    }

    const ms = Date.now() - t0;
    console.log("[clanker] fetch ok", { ms, count: out.length });

    return out;
  } catch (e) {
    console.error("[clanker] fetch failed", { err: safeErr(e) });
    throw e;
  } finally {
    clear();
  }
}
