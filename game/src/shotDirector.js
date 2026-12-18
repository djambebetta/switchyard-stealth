// Deterministic storyboard for ?shot=1..4. Each shot builds a real session, sets the scene
// (player position, a thrown breaker, a lure) and runs the real simulation for a few seconds so
// guards walk, cones recast and rings spread; then main.js paints it with the normal renderer.
//   1 cover: breaker-killed lamps, cones sliced by pillars, a near-miss "?" meter
//   2 recovery: a guard SEARCHING toward a LAST SEEN marker while the player slips away in shadow
//   3 lure: a brass lure's clink pulling a guard off its beat; footstep rings around a corner
//   4 atlas: the 3x3 Level Atlas of live miniatures
import { createSession, stepSession, NO_INPUT } from './gameSession.js';
import { createAtlasPreviews } from './atlasRenderer.js';
import { TILE } from './geometry.js';
import { lureLandingPoint, throwLure } from './lureGadget.js';
import { ARCHETYPES } from './patrolRoutes.js';
import { recastCone } from './guardAi.js';
import { STATE, startSearch } from './suspicionRecovery.js';
import { isPointLit } from './shadowPolygons.js';

const STEP = 1 / 60;
const at = (tx, ty) => ({ x: tx * TILE + TILE / 2, y: ty * TILE + TILE / 2 });

function run(session, seconds, input = NO_INPUT) {
  for (let t = 0; t < seconds; t += STEP) stepSession(session, input, STEP);
}

function placePlayer(session, tx, ty, facingDeg, sneaking = false) {
  const p = at(tx, ty);
  Object.assign(session.player, p, { facing: (facingDeg * Math.PI) / 180, sneaking });
  const { level } = session;
  session.playerLit = isPointLit(p.x, p.y, level.lamps, session.lampOn, level.segments);
}

function throwBreakerQuietly(session, id) {
  const b = session.level.breakers[id];
  session.breakerOpen[id] = true;
  for (const l of b.lamps) session.lampOn[l] = false;
  session.stats.breakersFlipped += 1;
}

function poseGuard(session, g, tx, ty, facingDeg) {
  Object.assign(g, at(tx, ty), { facing: (facingDeg * Math.PI) / 180 });
  g.cone = recastCone(g, session.level);
}

function coverShot() {
  const s = createSession(4);
  throwBreakerQuietly(s, 0);
  placePlayer(s, 11, 7, 10, true);
  run(s, 3.2);
  placePlayer(s, 11, 7, 10, true);
  const [patrol] = s.guards;
  poseGuard(s, patrol, 7, 10, -30);
  s.rings = s.rings.filter((r) => r.color !== ARCHETYPES.patrolman.color);
  patrol.state = STATE.SUSPICIOUS;
  patrol.suspicion = 0.62;
  patrol.peak = 0.62;
  patrol.attention = { ...s.player };
  s.time = 47;
  s.stats.nearMisses = 1;
  return {
    mode: 'play',
    session: s,
    time: 3.2,
    banner: { title: 'KILL THE LIGHTS.', text: 'Throw a brass breaker: its lamps die and the floor turns to safe indigo shadow.', color: '#fcd34d' },
  };
}

function recoveryShot() {
  const s = createSession(2);
  throwBreakerQuietly(s, 1);
  placePlayer(s, 26, 3, -20);
  run(s, 1.0);
  const [patrol] = s.guards;
  poseGuard(s, patrol, 13, 6, 0);
  startSearch(patrol, at(21, 6).x, at(21, 6).y, 'LAST SEEN');
  patrol.searchT = 4.2;
  patrol.alarm = 0.18;
  s.stats.alerts = 1;
  run(s, 0.9);
  placePlayer(s, 27, 3, -15, true);
  s.time = 63;
  return {
    mode: 'play',
    session: s,
    time: 1.9,
    banner: { title: 'SEEN? VANISH.', text: 'Stay in shadow: the LAST SEEN search runs down and the guard gives up.', color: '#fb923c' },
  };
}

function lureShot() {
  const s = createSession(6);
  placePlayer(s, 14, 11, 180, true);
  run(s, 2.4, { ...NO_INPUT, sneak: true });
  throwLure(s, at(10, 10).x, at(10, 10).y);
  run(s, 0.95, { ...NO_INPUT, sneak: true });
  placePlayer(s, 14, 11, 160, true);
  s.time = 38;
  return {
    mode: 'play',
    session: s,
    time: 3.4,
    aimLanding: lureLandingPoint(s, at(22, 10).x, at(22, 10).y),
    banner: { title: 'THROW A LURE.', text: 'Its clink pulls guards off their beat. Footstep rings show guards through walls.', color: '#e0a43a' },
  };
}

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
