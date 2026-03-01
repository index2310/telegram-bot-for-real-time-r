import { getDb } from "../lib/db.js";
import { cfg } from "../lib/config.js";
import { safeErr } from "../lib/safeErr.js";

const COL = "chatSettings";

function defaults() {
  return {
    enabled: false,
    minLiquidity: cfg.MIN_LIQUIDITY_DEFAULT || 0,
    sources: {
      raydium: true,
      clanker: !!cfg.CLANKER_SOURCE_ENDPOINT,
    },
  };
}

export async function getOrCreateChatSettings(chatId) {
  const db = await getDb();
  if (!db) throw new Error("DB_NOT_CONNECTED");

  const existing = await db.collection(COL).findOne({ chatId: String(chatId) });
  if (existing) return existing;

  const base = defaults();
  const doc = {
    chatId: String(chatId),
    ...base,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  try {
    await db.collection(COL).insertOne(doc);
    return doc;
  } catch (e) {
    console.error("[db] insert failed", { collection: COL, op: "insertOne", err: safeErr(e) });
    const after = await db.collection(COL).findOne({ chatId: String(chatId) });
    if (after) return after;
    throw e;
  }
}

export async function updateChatSettings(chatId, patch) {
  const db = await getDb();
  if (!db) throw new Error("DB_NOT_CONNECTED");

  const mutable = { ...patch };
  delete mutable._id;
  delete mutable.createdAt;
  delete mutable.chatId;

  // Merge sources patch carefully
  let set = { ...mutable, updatedAt: new Date() };
  if (mutable.sources && typeof mutable.sources === "object") {
    delete set.sources;
    for (const [k, v] of Object.entries(mutable.sources)) {
      set["sources." + k] = !!v;
    }
  }

  try {
    await db.collection(COL).updateOne(
      { chatId: String(chatId) },
      {
        $setOnInsert: { createdAt: new Date() },
        $set: set,
      },
      { upsert: true }
    );
  } catch (e) {
    console.error("[db] update failed", { collection: COL, op: "updateOne", err: safeErr(e) });
    throw e;
  }

  return getOrCreateChatSettings(chatId);
}

export async function listEnabledChats() {
  const db = await getDb();
  if (!db) return [];
  return db.collection(COL).find({ enabled: true }).toArray();
}
