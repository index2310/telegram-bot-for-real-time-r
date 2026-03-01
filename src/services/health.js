const health = {
  lastPollAt: null,
  sources: {
    raydium: { lastSuccessAt: null, lastError: "" },
    clanker: { lastSuccessAt: null, lastError: "" },
  },
};

export function setPollCycle(ts) {
  health.lastPollAt = ts || new Date();
}

export function setSourceSuccess(source, ts) {
  const s = health.sources[source];
  if (!s) return;
  s.lastSuccessAt = ts || new Date();
  s.lastError = "";
}

export function setSourceError(source, msg) {
  const s = health.sources[source];
  if (!s) return;
  s.lastError = String(msg || "").slice(0, 240);
}

export function getHealth() {
  return health;
}
