What this bot does

This Telegram bot monitors newly listed Solana trading pairs from Raydium (always on) and an optional secondary source called Clanker (only if configured). When it detects a new pair, it posts an alert message into chats where alerts are enabled.

Setup

1) Create a Telegram bot with BotFather and get the token.
2) Create a MongoDB database and get the connection string.
3) Set environment variables (see .env.sample).
4) Run:
   npm run build
   npm run start

Environment variables

1) TELEGRAM_BOT_TOKEN (required)
Telegram bot token.

2) MONGODB_URI (required)
MongoDB connection string used for chat settings and deduplication.

3) PAIR_POLL_INTERVAL_MS (optional)
Polling interval in milliseconds. The bot clamps it to a safe range of 15000 to 60000.

4) DEXSCREENER_BASE_URL (optional)
Base URL for Dexscreener links. Default is https://dexscreener.com.

5) RAYDIUM_SOURCE (optional)
Raydium API base URL. Default is https://api.raydium.io.

6) CLANKER_SOURCE_ENDPOINT (optional)
If set, enables the Clanker source. Must be a full URL returning JSON.

7) SOURCE_HTTP_TIMEOUT_MS (optional)
HTTP timeout for source calls. Default 15000.

8) SOURCE_MAX_ITEMS (optional)
Max items processed per fetch per source. Default 200.

Commands

1) /start
Shows what the bot does and the current chat settings.

2) /help
Shows command list, alert field explanations, and troubleshooting.

3) /status
Shows runtime health: last poll time, last successful fetch per source, last error per source, plus current chat settings.

4) /settings
Configure this chat.

Usage examples:
1) /settings on
2) /settings off
3) /settings min 5000
4) /settings raydium on
5) /settings clanker on (only if configured)

Group rules

In group and supergroup chats, only chat admins can change settings.

How polling works

The bot runs a background loop. On each cycle it:
1) Loads enabled chats from MongoDB.
2) Fetches current pairs from Raydium and optionally Clanker.
3) For each enabled chat, filters by min liquidity and enabled sources.
4) Deduplicates per chat and pair using the seenPairs collection.
5) Sends an alert message with buttons.

Alert fields

Pair
The base and quote symbols/names when available.

baseMint and quoteMint
The Solana token mint addresses (contract addresses). These are copy-friendly.

pool
The pool or pair address when available. This is used to build the Dexscreener link.

Liquidity
Shown in USD when the source provides it. If not available, it will show n/a.

Links
View on Dexscreener opens the pair page when the pool address is known.
Swap opens Raydium swap (best effort), otherwise falls back to Dexscreener.

Database collections

1) chatSettings
{ chatId, enabled, minLiquidity, sources:{raydium, clanker}, createdAt, updatedAt }

2) seenPairs
{ chatId, pairId, firstSeenAt, createdAt, updatedAt }

MongoDB write safety

This project uses $setOnInsert for createdAt and $set for updatedAt. createdAt is never overwritten on updates.
