// The signature mechanic: brass circuit breakers on the switchyard walls. Each one is wired by a
// floor conduit to one or more overhead lamps; throwing it kills those lamps and turns their lit
// floor into safe indigo shadow. The clunk is loud: a guard close by comes to look.
import { distance } from './geometry.js';
import { emitRing, emitSound } from './footstepAcoustics.js';

export const BREAKER_REACH = 46;
export const BREAKER_CLUNK_RADIUS = 150;

/** The breaker the player can reach right now, nearest first, or null. */
export function breakerInReach(session) {
  const p = session.player;
  let best = null;
  let bestD = BREAKER_REACH;
  for (const b of session.level.breakers) {
    const d = distance(p.x, p.y, b.x, b.y);
    if (d <= bestD) {
      best = b;
      bestD = d;
    }
  }
  return best;
}

/** Throw a breaker: its lamps go dark (or come back on), and the clunk carries. */
export function toggleBreaker(session, breaker) {
  const open = !session.breakerOpen[breaker.id];
  session.breakerOpen[breaker.id] = open;
  for (const id of breaker.lamps) session.lampOn[id] = !open;
  session.stats.breakersFlipped += 1;
  emitSound(session, breaker.x, breaker.y, BREAKER_CLUNK_RADIUS, 'breaker');
  emitRing(session, breaker.x, breaker.y, BREAKER_CLUNK_RADIUS, 'breaker', '#f5b942');
  session.cues.push({ kind: open ? 'breakerOff' : 'breakerOn' });
  session.floaters.push({ x: breaker.x, y: breaker.y - 26, text: open ? 'LAMPS OUT' : 'LAMPS ON', color: open ? '#a5b4fc' : '#fcd34d', t: 0, life: 1.4 });
}

/** Floor conduit from a breaker to a lamp: out from the wall, along x, then along y. */
export function conduitPath(breaker, lamp) {
  return [
    { x: breaker.x, y: breaker.y },
    { x: lamp.x, y: breaker.y },
    { x: lamp.x, y: lamp.y },
  ];
}

/** How many breakers are thrown (open), for the HUD. */
export function breakersThrown(session) {
  return session.breakerOpen.filter(Boolean).length;
}
