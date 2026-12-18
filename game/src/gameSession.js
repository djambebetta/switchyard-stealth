// One attempt at one vault: the whole simulation state and its fixed-step update. No DOM and no
// audio here: the session queues audio cues and floating words, and the browser side plays and
// draws them. The selftest drives this module directly in Node.
import { pointInRect } from './geometry.js';
import { loadLevel } from './levelLoader.js';
import { LEVEL_BLUEPRINTS } from './levelCatalog.js';
import { createGuard, stepGuard } from './guardAi.js';
import { createPlayer, movePlayer } from './playerController.js';
import { computeLampPolygon, isPointLit } from './shadowPolygons.js';
import { breakerInReach, toggleBreaker } from './breakerSwitches.js';
import { stepLures, throwLure } from './lureGadget.js';
import { deliverSounds, stepRings, trackPlayerFootsteps } from './footstepAcoustics.js';
import { STATE } from './suspicionRecovery.js';

const levelCache = new Map();

/** The loaded level for a catalogue index (cached: levels never change). */
export function getLevel(index) {
  if (!levelCache.has(index)) {
    const level = loadLevel(LEVEL_BLUEPRINTS[index], index);
    level.lampPolygons = level.lamps.map((lamp) => computeLampPolygon(lamp, level.segments));
    levelCache.set(index, level);
  }
  return levelCache.get(index);
}

export const NO_INPUT = Object.freeze({ moveX: 0, moveY: 0, sneak: false, interact: false, throwAt: null });

/** opts.preview: guards patrol but never perceive (the live Level Atlas). */
export function createSession(index, opts = {}) {
  const level = getLevel(index);
  const session = {
    level,
    index,
    preview: !!opts.preview,
    player: createPlayer(level.spawn),
    guards: [],
    lampOn: level.lamps.map(() => true),
    breakerOpen: level.breakers.map(() => false),
    luresLeft: level.lures,
    lures: [],
    rings: [],
    sounds: [],
    cues: [],
    floaters: [],
    log: [], // recent guard events {t, guard, event}: lets the selftest explain every alert state
    playerLit: false,
    time: 0,
    stats: { alerts: 0, nearMisses: 0, luresUsed: 0, breakersFlipped: 0, recoveries: 0 },
    outcome: null, // 'cleared' | 'caught'
    outcomeT: 0,
    caughtBy: null,
  };
  session.guards = level.guardSpecs.map((spec, id) => createGuard(spec, id, level));
  session.playerLit = isPointLit(session.player.x, session.player.y, level.lamps, session.lampOn, level.segments);
  return session;
}

/** A floating word over guard g; it rides above the guard's head (and its meter) as it walks. */
function floater(session, g, text, color) {
  session.floaters.push({ x: g.x, y: g.y, follow: g, text, color, t: 0, life: 1.5 });
}

const LOG_LIMIT = 64;

/** React to what a guard's detection did this step: stats, floating words, audio cues. */
function reportGuardEvent(session, g, event) {
  session.log.push({ t: session.time, guard: g.id, event });
  if (session.log.length > LOG_LIMIT) session.log.shift();
  switch (event) {
    case 'suspicious':
      session.cues.push({ kind: 'suspicious' });
      break;
    case 'spotted':
    case 'heard':
      session.stats.alerts += 1;
      floater(session, g, event === 'heard' ? 'HEARD YOU!' : 'SPOTTED!', '#fb923c');
      session.cues.push({ kind: 'searching' });
      break;
    case 'investigate':
      floater(session, g, 'WHAT WAS THAT?', '#fcd34d');
      session.cues.push({ kind: 'investigate' });
      break;
    case 'nearMiss':
      session.stats.nearMisses += 1;
      floater(session, g, 'NEAR MISS!', '#fde047');
      session.cues.push({ kind: 'nearMiss' });
      break;
    case 'recovered':
      session.stats.recoveries += 1;
      floater(session, g, 'LOST YOU…', '#86efac');
      session.cues.push({ kind: 'recovered' });
      break;
    case 'alarm':
      session.outcome = 'caught';
      session.caughtBy = g;
      session.cues.push({ kind: 'alarm' });
      break;
    default:
  }
}

/** Advance the session by dt seconds with the given input. */
export function stepSession(session, input, dt) {
  const { level } = session;
  if (session.outcome) {
    session.outcomeT += dt;
    stepRings(session, dt);
    return;
  }
  session.time += dt;
  if (!session.preview) {
    const moved = movePlayer(session, input, dt);
    trackPlayerFootsteps(session, moved);
    if (input.interact) {
      const b = breakerInReach(session);
      if (b) toggleBreaker(session, b);
    }
    if (input.throwAt) throwLure(session, input.throwAt.x, input.throwAt.y);
  }
  session.playerLit = isPointLit(session.player.x, session.player.y, level.lamps, session.lampOn, level.segments);
  stepLures(session, dt);
  for (const g of session.guards) {
    const event = stepGuard(g, session, dt, !session.preview);
    if (event) reportGuardEvent(session, g, event);
    if (session.outcome) break;
  }
  if (!session.preview) for (const { guard, event } of deliverSounds(session)) reportGuardEvent(session, guard, event);
  else {
    // Atlas miniatures: nothing plays their footsteps, so drop the queues they would build up.
    session.sounds.length = 0;
    session.cues.length = 0;
  }
  stepRings(session, dt);
  for (const f of session.floaters) f.t += dt;
  session.floaters = session.floaters.filter((f) => f.t < f.life);
  if (!session.outcome && !session.preview && pointInRect(session.player.x, session.player.y, level.exit)) {
    session.outcome = 'cleared';
    session.cues.push({ kind: 'exit' });
  }
}

/** The worst state any guard is in, for the HUD's status chip and music. */
export function worstGuardState(session) {
  const rank = { [STATE.UNAWARE]: 0, [STATE.SUSPICIOUS]: 1, [STATE.SEARCHING]: 2, [STATE.ALARM]: 3 };
  let worst = STATE.UNAWARE;
  for (const g of session.guards) if (rank[g.state] > rank[worst]) worst = g.state;
  return worst;
}

/** Ghost rank from the run's stats: GHOST (never alerted), SHADOW (one alert), else AGENT. */
export function ghostRank(stats) {
  if (stats.alerts === 0) return 'GHOST';
  if (stats.alerts === 1) return 'SHADOW';
  return 'AGENT';
}
