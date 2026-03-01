import { getDb } from "../lib/db.js";
import { safeErr } from "../lib/safeErr.js";

const COL = "seenPairs";

export async function markSeenIfNew({ chatId, pairId, firstSeenAt }) {
  const db = await getDb();
  if (!db) throw new Error("DB_NOT_CONNECTED");

  try {
    const res = await db.collection(COL).updateOne(
      { chatId: String(chatId), pairId: String(pairId) },
      {
        $setOnInsert: { createdAt: new Date(), firstSeenAt: firstSeenAt || new Date() },
        $set: { updatedAt: new Date() },
      },
      { upsert: true }
    );

    // If upsertedCount===1, it's new for this chat.
    return res?.upsertedCount === 1;
  } catch (e) {
    console.error("[db] write failed", { collection: COL, op: "updateOne", err: safeErr(e) });
    throw e;
  }
}
