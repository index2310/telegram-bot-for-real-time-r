import { cfg } from "../lib/config.js";
import { safeErr } from "../lib/safeErr.js";
import { getOrCreateChatSettings, updateChatSettings } from "../services/chatSettings.js";

async function isChatAdmin(ctx) {
  const t = ctx.chat?.type;
  if (t !== "group" && t !== "supergroup") return true;

  try {
    const userId = ctx.from?.id;
    if (!userId) return false;
    const m = await ctx.api.getChatMember(ctx.chat.id, userId);
    return m?.status === "creator" || m?.status === "administrator";
  } catch (e) {
    console.warn("[settings] getChatMember failed", { err: safeErr(e) });
    return false;
  }
}

function usageLines(clankerConfigured) {
  const lines = [
    "Settings commands:",
    "/settings - show current settings",
    "/settings on|off - enable/disable alerts",
    "/settings min <number> - set minimum liquidity threshold",
    "/settings raydium on|off - toggle Raydium source",
  ];
  if (clankerConfigured) lines.push("/settings clanker on|off - toggle Clanker source");
  return lines;
}

export default function register(bot) {
  bot.command("settings", async (ctx) => {
    const chatId = ctx.chat?.id;
    if (!chatId) return ctx.reply("Couldn't read chat info.");

    const clankerConfigured = !!cfg.CLANKER_SOURCE_ENDPOINT;

    const text = (ctx.message?.text || "").trim();
    const args = text.split(/\s+/).slice(1);

    const adminOk = await isChatAdmin(ctx);
    if (!adminOk) {
      return ctx.reply("Only chat admins can change settings in groups.");
    }

    if (args.length === 0) {
      const s = await getOrCreateChatSettings(String(chatId));
      const lines = [
        "Current settings:",
        "Enabled: " + (s.enabled ? "yes" : "no"),
        "Min liquidity: " + String(s.minLiquidity || 0),
        "Sources: raydium=" + (s.sources?.raydium ? "on" : "off") + ", clanker=" + (s.sources?.clanker ? "on" : "off"),
        "",
        ...usageLines(clankerConfigured),
      ];
      return ctx.reply(lines.join("\n"));
    }

    const a0 = String(args[0] || "").toLowerCase();

    // /settings on|off
    if (a0 === "on" || a0 === "off") {
      await updateChatSettings(String(chatId), { enabled: a0 === "on" });
      const s = await getOrCreateChatSettings(String(chatId));
      return ctx.reply("Updated. Enabled: " + (s.enabled ? "yes" : "no"));
    }

    // /settings min <number>
    if (a0 === "min") {
      const n = Number(args[1]);
      if (!Number.isFinite(n) || n < 0) {
        return ctx.reply("Invalid value. Example: /settings min 5000");
      }
      await updateChatSettings(String(chatId), { minLiquidity: n });
      const s = await getOrCreateChatSettings(String(chatId));
      return ctx.reply("Updated. Min liquidity: " + String(s.minLiquidity || 0));
    }

    // /settings raydium on|off
    if (a0 === "raydium") {
      const v = String(args[1] || "").toLowerCase();
      if (v !== "on" && v !== "off") {
        return ctx.reply("Usage: /settings raydium on|off");
      }
      await updateChatSettings(String(chatId), { sources: { raydium: v === "on" } });
      const s = await getOrCreateChatSettings(String(chatId));
      return ctx.reply("Updated. Raydium: " + (s.sources?.raydium ? "on" : "off"));
    }

    // /settings clanker on|off
    if (a0 === "clanker") {
      if (!clankerConfigured) {
        return ctx.reply("Clanker source is not configured on this deployment.");
      }
      const v = String(args[1] || "").toLowerCase();
      if (v !== "on" && v !== "off") {
        return ctx.reply("Usage: /settings clanker on|off");
      }
      await updateChatSettings(String(chatId), { sources: { clanker: v === "on" } });
      const s = await getOrCreateChatSettings(String(chatId));
      return ctx.reply("Updated. Clanker: " + (s.sources?.clanker ? "on" : "off"));
    }

    return ctx.reply(usageLines(clankerConfigured).join("\n"));
  });
}
