import { MongoClient } from "mongodb";
import { cfg } from "./config.js";
import { safeErr } from "./safeErr.js";

let _client = null;
let _db = null;
let _connecting = null;

export async function getDb() {
  if (_db) return _db;
  if (!cfg.MONGODB_URI) return null;
  if (_connecting) return _connecting;

  _connecting = (async () => {
    try {
      _client = new MongoClient(cfg.MONGODB_URI, { maxPoolSize: 5 });
      await _client.connect();
      _db = _client.db();
      await ensureIndexes(_db);
      console.log("[db] connected");
      return _db;
    } catch (e) {
      console.error("[db] connect failed", { err: safeErr(e) });
      throw e;
    } finally {
      _connecting = null;
    }
  })();

  return _connecting;
}

export async function ensureDbConnected() {
  await getDb();
}

async function ensureIndexes(db) {
  // Never create _id indexes.
  await db.collection("chatSettings").createIndex({ chatId: 1 }, { unique: true });
  await db.collection("seenPairs").createIndex({ chatId: 1, pairId: 1 }, { unique: true });
  await db.collection("seenPairs").createIndex({ updatedAt: -1 });
}
