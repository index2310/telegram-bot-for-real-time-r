import { getOrCreateChatSettings } from "../services/chatSettings.js";
import { cfg } from "../lib/config.js";

function fmtSettings(s) {
  return [
    "Enabled: " + (s.enabled ? "yes" : "no"),
    "Min liquidity: " + String(s.minLiquidity || 0),
    "Sources: raydium=" + (s.sources?.raydium ? "on" : "off") + ", clanker=" + (s.sources?.clanker ? "on" : "off"),
  ].join("\n");
}

export default function register(bot) {
  bot.command("start", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return ctx.reply("Couldn't read chat info.");

    const s = await getOrCreateChatSettings(String(chatId));

    const clankerConfigured = !!cfg.CLANKER_SOURCE_ENDPOINT;

    const lines = [
      "Raydium Pair Alerts Bot is running.",
      "",
      "It monitors newly listed Solana trading pairs and posts alerts with token mints, pool address (when available), liquidity, and buttons to view/swap.",
      "",
      "To enable alerts in this chat, use /settings on.",
      "To change filters (like minimum liquidity), use /settings min <number>.",
      "",
      "Current chat status:",
      fmtSettings(s),
      "",
      clankerConfigured
        ? "Clanker source is configured and can be toggled with /settings clanker on|off."
        : "Clanker source is not configured on this deployment (CLANKER_SOURCE_ENDPOINT is missing).",
    ];

    await ctx.reply(lines.join("\n"));
  });
}
