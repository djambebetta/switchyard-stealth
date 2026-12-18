// Brass lures: a small fitting thrown toward the mouse cursor. It arcs over the floor, stops
// short of any wall in its way, and clinks on landing: a loud noise that pulls every guard in
// earshot off its patrol to come and look. Each vault gives a limited number.
import { castRay, distance } from './geometry.js';
import { emitRing, emitSound } from './footstepAcoustics.js';

export const LURE_RANGE = 250;
export const LURE_NOISE = 210;
const FLIGHT_SPEED = 520;

/** Where a lure thrown from the player toward (tx, ty) will land: range-capped, short of walls. */
export function lureLandingPoint(session, tx, ty) {
  const p = session.player;
  const a = Math.atan2(ty - p.y, tx - p.x);
  const want = Math.min(distance(p.x, p.y, tx, ty), LURE_RANGE);
  const free = castRay(p.x, p.y, a, want + 10, session.level.segments) - 10;
  const d = Math.max(0, Math.min(want, free));
  return { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d };
}

/** Is (x, y) a world point inside the vault? Clicks on HUD bars or margins map outside it. */
export function insideLevel(level, x, y) {
  return x >= 0 && y >= 0 && x <= level.width && y <= level.height;
}

/** Throw a lure if any are left and the target is inside the vault. Returns true when thrown. */
export function throwLure(session, tx, ty) {
  if (session.luresLeft <= 0 || !insideLevel(session.level, tx, ty)) return false;
  const p = session.player;
  const land = lureLandingPoint(session, tx, ty);
  const dur = Math.max(0.18, distance(p.x, p.y, land.x, land.y) / FLIGHT_SPEED);
  session.lures.push({ fromX: p.x, fromY: p.y, x: land.x, y: land.y, t: 0, dur, landed: false });
  session.luresLeft -= 1;
  session.stats.luresUsed += 1;
  session.cues.push({ kind: 'throw' });
  return true;
}

/** Fly lures; on landing, three rings ripple out and the clink is heard. */
export function stepLures(session, dt) {
  for (const lure of session.lures) {
    lure.t += dt;
    if (!lure.landed && lure.t >= lure.dur) {
      lure.landed = true;
      emitSound(session, lure.x, lure.y, LURE_NOISE, 'lure');
      for (let i = 0; i < 3; i++) emitRing(session, lure.x, lure.y, LURE_NOISE, 'lure', '#e0a43a', i * 0.32);
      session.cues.push({ kind: 'clink', x: lure.x, y: lure.y });
    }
  }
}

/** Current drawn position of a lure (with a little arc while in flight). */
export function lurePosition(lure) {
  const k = Math.min(1, lure.t / lure.dur);
  return {
    x: lure.fromX + (lure.x - lure.fromX) * k,
    y: lure.fromY + (lure.y - lure.fromY) * k,
    lift: lure.landed ? 0 : Math.sin(k * Math.PI) * 18,
  };
}
