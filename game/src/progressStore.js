// Per-vault records kept in localStorage: cleared, ghosted, best time, plus the last run's
// debrief line for the Atlas. Storage can be unavailable (private windows); then records last
// for this visit only.

const KEY = 'switchyard.progress.v1';

export function loadProgress() {
  try {
    const raw = window.localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fall through to a fresh record
  }
  return { vaults: {}, lastRun: null };
}

export function saveProgress(progress) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(progress));
  } catch {
    // storage unavailable: keep in memory only
  }
}

/** Fold a cleared run into the records; returns the updated record for that vault. */
export function recordClear(progress, index, levelName, stats, time, rank) {
  const prev = progress.vaults[index] ?? { cleared: false, ghost: false, bestTime: null, bestRank: null };
  const rec = {
    cleared: true,
    ghost: prev.ghost || rank === 'GHOST',
    bestTime: prev.bestTime === null ? time : Math.min(prev.bestTime, time),
    bestRank: rank === 'GHOST' || prev.bestRank === 'GHOST' ? 'GHOST' : rank === 'SHADOW' || prev.bestRank === 'SHADOW' ? 'SHADOW' : rank,
  };
  progress.vaults[index] = rec;
  progress.lastRun = { index, levelName, rank, time, alerts: stats.alerts, lures: stats.luresUsed, breakers: stats.breakersFlipped, nearMisses: stats.nearMisses };
  saveProgress(progress);
  return rec;
}
