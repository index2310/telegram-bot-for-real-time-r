import "dotenv/config";

import { run } from "@grammyjs/runner";
import { cfg } from "./lib/config.js";
import { createBot } from "./bot.js";
import { safeErr } from "./lib/safeErr.js";
import { ensureDbConnected } from "./lib/db.js";
import { createPoller } from "./services/poller.js";

process.on("unhandledRejection", (e) => {
  console.error("[process] unhandledRejection", { err: safeErr(e) });
  process.exit(1);
});
process.on("uncaughtException", (e) => {
  console.error("[process] uncaughtException", { err: safeErr(e) });
  process.exit(1);
});

async function boot() {
  console.log("[boot] starting", {
    TELEGRAM_BOT_TOKEN_set: !!cfg.TELEGRAM_BOT_TOKEN,
    MONGODB_URI_set: !!cfg.MONGODB_URI,
    CLANKER_SOURCE_ENDPOINT_set: !!cfg.CLANKER_SOURCE_ENDPOINT,
  });

  if (!cfg.TELEGRAM_BOT_TOKEN) {
    console.error("TELEGRAM_BOT_TOKEN is required. Set it in environment variables and redeploy.");
    process.exit(1);
  }

  if (!cfg.MONGODB_URI) {
    console.error("MONGODB_URI is required. Set it in environment variables and redeploy.");
    process.exit(1);
  }

  await ensureDbConnected();

  const bot = createBot(cfg.TELEGRAM_BOT_TOKEN);

  bot.catch((err) => {
    console.error("[bot] error", {
      updateId: err?.ctx?.update?.update_id,
      err: safeErr(err?.error || err),
    });
  });

  try {
    await bot.api.deleteWebhook({ drop_pending_updates: true });
  } catch (e) {
    console.warn("[boot] deleteWebhook failed", { err: safeErr(e) });
  }

  // Init bot info early (ctx.me / bot.botInfo)
  try {
    await bot.init();
  } catch (e) {
    console.warn("[boot] bot.init failed", { err: safeErr(e) });
  }

  try {
    await bot.api.setMyCommands([
      { command: "start", description: "Welcome and current status" },
      { command: "help", description: "How to use the bot" },
      { command: "status", description: "Runtime health and chat settings" },
      { command: "settings", description: "Configure alerts for this chat" },
    ]);
  } catch (e) {
    console.warn("[boot] setMyCommands failed", { err: safeErr(e) });
  }

  const poller = createPoller({ bot });
  poller.start();

  let runner = null;
  let backoffMs = 2000;
  const maxBackoffMs = 20000;

  async function startPolling() {
    if (runner) return;
    console.log("[polling] starting", { concurrency: 1 });

    try {
      runner = run(bot, { concurrency: 1 });
      backoffMs = 2000;
    } catch (e) {
      const msg = safeErr(e);
      console.error("[polling] start failed", { err: msg });

      // Handle common deploy overlap / 409 conflicts by backing off and retrying.
      runner = null;
      await new Promise((r) => setTimeout(r, backoffMs));
      backoffMs = Math.min(maxBackoffMs, Math.floor(backoffMs * 2.5));
      return startPolling();
    }

    // If runner crashes later, reset and retry.
    runner.task
      .catch((e) => {
        console.error("[polling] runner crashed", { err: safeErr(e) });
      })
      .finally(async () => {
        runner = null;
        await new Promise((r) => setTimeout(r, backoffMs));
        backoffMs = Math.min(maxBackoffMs, Math.floor(backoffMs * 2.5));
        startPolling();
      });
  }

  await startPolling();

  // Lightweight memory log
  setInterval(() => {
    const m = process.memoryUsage();
    console.log("[mem]", {
      rssMB: Math.round(m.rss / 1e6),
      heapUsedMB: Math.round(m.heapUsed / 1e6),
    });
  }, 60000).unref();
}

boot().catch((e) => {
  console.error("[boot] fatal", { err: safeErr(e) });
  process.exit(1);
});
