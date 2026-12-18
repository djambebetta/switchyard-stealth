// Deterministic storyboard for ?shot=1..4. Every play shot is a genuine simulation state: the
// director only places the player at a start point and then drives the real session with the
// same {moveX, moveY, sneak, interact, throwAt} input a player would give. It never writes guard
// state, suspicion, alarm, search timers or stats; the selftest greps this file to keep it so.
//   1 cover: a breaker-killed lamp's footprint, cones sliced by pillars, a real near-miss "?"
//   2 recovery: a guard SEARCHING a LAST SEEN marker after it really spotted the player, who has
//     slipped into the dark by the thrown breaker
//   3 lure: a brass lure's clink pulling two guards off their beats
//   4 atlas: the 3x3 Level Atlas of live miniatures (with demo save data, see atlasShot)
import { createSession, stepSession, NO_INPUT } from './gameSession.js';
import { createAtlasPreviews } from './atlasRenderer.js';
import { TILE } from './geometry.js';
import { lureLandingPoint } from './lureGadget.js';
import { STATE } from './suspicionRecovery.js';
import { isPointLit } from './shadowPolygons.js';

const STEP = 1 / 60;
const at = (tx, ty) => ({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });

/** Step the real session for `seconds` with one held input. */
function run(session, seconds, input = NO_INPUT) {
  for (let t = 0; t < seconds; t += STEP) stepSession(session, input, STEP);
}

/** Step until pred() holds (or `limit` seconds pass); returns whether it held. */
function runUntil(session, pred, limit, input = NO_INPUT) {
  for (let t = 0; t < limit; t += STEP) {
    if (pred()) return true;
    stepSession(session, input, STEP);
  }
  return pred();
}

/** Hold the movement keys toward each tile waypoint in turn, for at most `seconds`. */
function walkVia(session, waypoints, seconds, sneak = false) {
  const route = waypoints.map(([tx, ty]) => at(tx, ty));
  for (let t = 0; t < seconds && route.length && !session.outcome; t += STEP) {
    const p = session.player;
    const dx = route[0].x - p.x;
    const dy = route[0].y - p.y;
    if (Math.hypot(dx, dy) < 4) {
      route.shift();
      continue;
    }
    stepSession(session, { ...NO_INPUT, moveX: dx, moveY: dy, sneak }, STEP);
  }
}

/** Set the player down at a start tile (a staging position, like a level spawn). */
function placePlayer(session, tx, ty, facingDeg) {
  const p = at(tx, ty);
  Object.assign(session.player, p, { facing: (facingDeg * Math.PI) / 180 });
  const { level } = session;
  session.playerLit = isPointLit(p.x, p.y, level.lamps, session.lampOn, level.segments);
}

/** Stand at a breaker and press E: the real toggle, with its clunk and LAMPS OUT. */
function throwBreaker(session, tx, ty) {
  placePlayer(session, tx, ty, -90);
  stepSession(session, { ...NO_INPUT, interact: true }, STEP);
}

function coverShot() {
  const s = createSession(4);
  const [patrol] = s.guards;
  // E at the west breaker: lamps 0 and 4 die. The clunk sends the Patrolman to look; it gives up.
  throwBreaker(s, 6, 5);
  // Wait in the killed lamp's footprint as the Patrolman's beat comes west along row 11.
  placePlayer(s, 14, 11, 0);
  const sneakStill = { ...NO_INPUT, sneak: true };
  runUntil(s, () => [STATE.SUSPICIOUS].includes(patrol.state) && patrol.suspicion >= 0.85, 60, sneakStill);
  // Seen at the edge of its shadow reach: sneak north until the pillar cuts the player out of the
  // cone. Out of sight, the "?" starts to drain.
  run(s, 0.8, { ...sneakStill, moveY: -1 });
  run(s, 0.2, sneakStill);
  return {
    mode: 'play',
    session: s,
    time: 3.2,
    banner: { title: 'KILL THE LIGHTS.', text: 'Dead lamps turn the floor to safe shadow.', color: '#fcd34d' },
  };
}

function recoveryShot() {
  const s = createSession(2);
  const [patrol] = s.guards;
  // Kill the lamp over the exit wing, then wait on the lit floor of the central hall.
  throwBreaker(s, 22, 4);
  placePlayer(s, 21, 6, 180);
  // The Patrolman's beat walks east into the hall and spots the player: the engine counts the
  // alert and drops the LAST SEEN marker.
  runUntil(s, () => [STATE.SEARCHING].includes(patrol.state), 30);
  // Break line of sight: east into the dark, then north toward the pocket by the thrown breaker.
  walkVia(s, [[26, 6], [26, 4], [25, 3]], 1.8);
  return {
    mode: 'play',
    session: s,
    time: 1.9,
    banner: { title: 'SEEN? VANISH.', text: 'Hide in shadow until the search runs out.', color: '#fb923c' },
  };
}

function lureShot() {
  const s = createSession(6);
  placePlayer(s, 14, 11, 180);
  const sneakStill = { ...NO_INPUT, sneak: true };
  run(s, 2.4, sneakStill);
  const lure = at(10, 10);
  stepSession(s, { ...sneakStill, throwAt: lure }, STEP);
  run(s, 1.1, sneakStill);
  return {
    mode: 'play',
    session: s,
    time: 3.4,
    aimLanding: lureLandingPoint(s, at(22, 10).x, at(22, 10).y),
    banner: { title: 'THROW A LURE.', text: 'The clink pulls guards off their beat.', color: '#e0a43a' },
  };
}

// The Atlas miniatures are live preview sessions, drawn by the real Atlas UI. The vault progress
// and the LAST RUN strip below are demo save data (a player five vaults in), not a played run.
function atlasShot() {
  const previews = createAtlasPreviews(5);
  const progress = {
    vaults: {
      0: { cleared: true, ghost: true, bestTime: 41, bestRank: 'GHOST' },
      1: { cleared: true, ghost: true, bestTime: 58, bestRank: 'GHOST' },
      2: { cleared: true, ghost: false, bestTime: 77, bestRank: 'SHADOW' },
      3: { cleared: true, ghost: true, bestTime: 69, bestRank: 'GHOST' },
      4: { cleared: true, ghost: false, bestTime: 95, bestRank: 'SHADOW' },
    },
    lastRun: { index: 4, levelName: 'INSULATOR STACKS', rank: 'SHADOW', time: 95, alerts: 1, lures: 2, breakers: 1, nearMisses: 3 },
  };
  return { mode: 'atlas', previews, progress, selected: 5, time: 5 };
}

export function stageShot(n) {
  if (n === 2) return recoveryShot();
  if (n === 3) return lureShot();
  if (n === 4) return atlasShot();
  return coverShot();
}
