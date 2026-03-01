import { getOrCreateChatSettings } from "../services/chatSettings.js";
import { getHealth } from "../services/health.js";

function fmt(v) {
  return v ? new Date(v).toISOString() : "never";
}

export default function register(bot) {
  bot.command("status", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return ctx.reply("Couldn't read chat info.");

    const s = await getOrCreateChatSettings(String(chatId));
    const h = getHealth();

    const lines = [
      "Runtime status:",
      "Last poll: " + fmt(h.lastPollAt),
      "Raydium last success: " + fmt(h.sources.raydium.lastSuccessAt) + (h.sources.raydium.lastError ? " (last error: " + h.sources.raydium.lastError + ")" : ""),
      "Clanker last success: " + fmt(h.sources.clanker.lastSuccessAt) + (h.sources.clanker.lastError ? " (last error: " + h.sources.clanker.lastError + ")" : ""),
      "",
      "Chat settings:",
      "Enabled: " + (s.enabled ? "yes" : "no"),
      "Min liquidity: " + String(s.minLiquidity || 0),
      "Sources: raydium=" + (s.sources?.raydium ? "on" : "off") + ", clanker=" + (s.sources?.clanker ? "on" : "off"),
    ];

    await ctx.reply(lines.join("\n"));
  });
}
