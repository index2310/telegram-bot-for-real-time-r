import { cfg } from "../lib/config.js";
import { safeErr } from "../lib/safeErr.js";
import { listEnabledChats } from "./chatSettings.js";
import { markSeenIfNew } from "./seenPairs.js";
import { fetchRaydiumPairs } from "./sources/raydium.js";
import { fetchClankerPairs } from "./sources/clanker.js";
import { setPollCycle, setSourceError, setSourceSuccess } from "./health.js";
import { buildAlert } from "./renderAlert.js";

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

function sourceEnabledForChat(chat, source) {
  return !!chat?.sources?.[source];
}

function passesFilters(chat, pair) {
  const minL = Number(chat?.minLiquidity || 0);
  const liq = Number(pair?.liquidityUsd ?? pair?.liquidity ?? 0);
  if (Number.isFinite(minL) && minL > 0 && Number.isFinite(liq) && liq < minL) return false;
  return true;
}

export function createPoller({ bot }) {
  let running = false;
  let stopping = false;
  let failStreak = 0;

  async function cycle() {
    const startedAt = new Date();
    setPollCycle(startedAt);

    const chats = await listEnabledChats();
    if (!chats.length) {
      console.log("[poll] cycle", { enabledChats: 0 });
      return;
    }

    const wantRaydium = chats.some((c) => sourceEnabledForChat(c, "raydium"));
    const wantClanker = !!cfg.CLANKER_SOURCE_ENDPOINT && chats.some((c) => sourceEnabledForChat(c, "clanker"));

    let raydiumPairs = [];
    let clankerPairs = [];

    if (wantRaydium) {
      try {
        console.log("[source] raydium fetch start");
        raydiumPairs = await fetchRaydiumPairs();
        setSourceSuccess("raydium", new Date());
        console.log("[source] raydium fetch ok", { count: raydiumPairs.length });
      } catch (e) {
        const msg = safeErr(e);
        setSourceError("raydium", msg);
        console.error("[source] raydium fetch failed", { err: msg });
      }
    }

    if (wantClanker) {
      try {
        console.log("[source] clanker fetch start");
        clankerPairs = await fetchClankerPairs();
        setSourceSuccess("clanker", new Date());
        console.log("[source] clanker fetch ok", { count: clankerPairs.length });
      } catch (e) {
        const msg = safeErr(e);
        setSourceError("clanker", msg);
        console.error("[source] clanker fetch failed", { err: msg });
      }
    }

    const allPairs = [...raydiumPairs, ...clankerPairs];

    let newAlerts = 0;

    for (const chat of chats) {
      const chatId = String(chat.chatId);

      const perChatPairs = allPairs.filter((p) => sourceEnabledForChat(chat, p.source));
      for (const pair of perChatPairs) {
        if (!passesFilters(chat, pair)) continue;

        const isNew = await markSeenIfNew({
          chatId,
          pairId: pair.pairId,
          firstSeenAt: pair.detectedAt,
        });

        if (!isNew) continue;

        const { text, keyboard } = buildAlert(pair);

        try {
          await bot.api.sendMessage(chatId, text, {
            reply_markup: keyboard,
            disable_web_page_preview: true,
          });
          newAlerts++;
        } catch (e) {
          console.error("[telegram] sendMessage failed", { chatId, err: safeErr(e) });
        }
      }
    }

    console.log("[poll] cycle done", {
      enabledChats: chats.length,
      fetched: allPairs.length,
      newAlerts,
    });
  }

  async function loop() {
    console.log("[poll] loop started", { intervalMs: cfg.PAIR_POLL_INTERVAL_MS });

    while (!stopping) {
      const t0 = Date.now();
      try {
        console.log("[poll] cycle start");
        await cycle();
        failStreak = 0;
      } catch (e) {
        failStreak++;
        console.error("[poll] cycle failed", { failStreak, err: safeErr(e) });
      }

      const elapsed = Date.now() - t0;
      const baseDelay = cfg.PAIR_POLL_INTERVAL_MS;
      const backoff = Math.min(60000, failStreak ? Math.floor(1000 * Math.pow(2, Math.min(6, failStreak))) : 0);
      const delay = Math.max(1000, baseDelay - elapsed) + backoff;
      await sleep(delay);
    }
  }

  return {
    start() {
      if (running) return;
      running = true;
      stopping = false;
      loop().catch((e) => {
        console.error("[poll] loop crashed", { err: safeErr(e) });
      });
    },
    stop() {
      stopping = true;
    },
  };
}
