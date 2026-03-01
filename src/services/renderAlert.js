import { InlineKeyboard } from "grammy";
import { cfg } from "../lib/config.js";

function shortAddr(a) {
  const s = String(a || "");
  if (s.length <= 12) return s;
  return s.slice(0, 4) + "…" + s.slice(-4);
}

function fmtNum(n) {
  if (!Number.isFinite(n)) return "n/a";
  if (n >= 1e9) return (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return (n / 1e3).toFixed(2) + "K";
  return String(Math.round(n * 100) / 100);
}

function dexscreenerPairUrl(poolAddress) {
  if (!poolAddress) return "";
  return cfg.DEXSCREENER_BASE_URL + "/solana/" + encodeURIComponent(String(poolAddress));
}

function raydiumSwapUrl({ baseMint, quoteMint }) {
  // Best-effort: Raydium swap UI supports inputMint/outputMint query params.
  if (!baseMint || !quoteMint) return "";
  return "https://raydium.io/swap/?inputMint=" + encodeURIComponent(String(quoteMint)) + "&outputMint=" + encodeURIComponent(String(baseMint));
}

export function buildAlert(pair) {
  const baseSym = pair.baseSymbol || "BASE";
  const quoteSym = pair.quoteSymbol || "QUOTE";
  const baseName = pair.baseName || "";
  const quoteName = pair.quoteName || "";

  const liqUsd = Number(pair.liquidityUsd);
  const liqNative = Number(pair.liquidity);

  const liquidityLine = Number.isFinite(liqUsd)
    ? ("Liquidity: $" + fmtNum(liqUsd))
    : (Number.isFinite(liqNative) ? ("Liquidity: " + fmtNum(liqNative)) : "Liquidity: n/a");

  const lines = [
    "New pair detected (" + String(pair.source || "source") + ")",
    "Detected: " + new Date(pair.detectedAt || Date.now()).toISOString(),
    pair.createdAt ? ("Listed: " + new Date(pair.createdAt).toISOString()) : "Listed: n/a",
    "",
    "Pair: " + baseSym + "/" + quoteSym,
    baseName || quoteName ? ("Tokens: " + (baseName || baseSym) + " / " + (quoteName || quoteSym)) : "Tokens: n/a",
    "",
    "baseMint: " + (pair.baseMint || "n/a") + (pair.baseMint ? (" (" + shortAddr(pair.baseMint) + ")") : ""),
    "quoteMint: " + (pair.quoteMint || "n/a") + (pair.quoteMint ? (" (" + shortAddr(pair.quoteMint) + ")") : ""),
    "pool: " + (pair.poolAddress || "n/a") + (pair.poolAddress ? (" (" + shortAddr(pair.poolAddress) + ")") : ""),
    "",
    liquidityLine,
    pair.priceUsd != null ? ("Price: " + String(pair.priceUsd)) : "Price: n/a",
  ];

  const dexUrl = dexscreenerPairUrl(pair.poolAddress);
  const swapUrl = raydiumSwapUrl({ baseMint: pair.baseMint, quoteMint: pair.quoteMint }) || dexUrl;

  const kb = new InlineKeyboard();
  if (dexUrl) kb.url("View on Dexscreener", dexUrl);
  if (swapUrl) kb.url("Swap", swapUrl);

  return {
    text: lines.join("\n"),
    keyboard: kb,
  };
}
