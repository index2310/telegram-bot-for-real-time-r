export default function register(bot) {
  bot.command("help", async (ctx) => {
    const lines = [
      "This bot tracks newly listed Solana trading pairs (Raydium, and optional Clanker) and posts alerts in chats where it is enabled.",
      "",
      "Commands:",
      "/start - Intro and current chat status",
      "/help - This help",
      "/status - Runtime health and current chat settings",
      "/settings - Configure alerts for this chat",
      "",
      "Alert fields:",
      "Pair: BASE/QUOTE symbols (best-effort)",
      "Mints: baseMint and quoteMint are the token contract (mint) addresses",
      "Pool: pair/pool address if available (used for Dexscreener link)",
      "Liquidity: shown in USD when available; otherwise native units",
      "",
      "Troubleshooting:",
      "If you see no alerts, make sure alerts are enabled via /settings and that your minimum liquidity threshold isn't filtering everything.",
      "In group chats, only admins can change settings.",
    ];

    await ctx.reply(lines.join("\n"));
  });
}
