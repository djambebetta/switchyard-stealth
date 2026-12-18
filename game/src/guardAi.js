// Guard bodies: walking the patrol beat, standing to stare when suspicious, pathing to a LAST
// SEEN marker or a lure when searching, then walking back. Each step a guard senses the player
// through its raycast cone (sight dims in shadow), moves, leaves footsteps and recasts its cone.
import { distance, turnToward } from './geometry.js';
import { findWalkPath } from './gridPathfinder.js';
import { ARCHETYPES, buildRoute, routeOrder } from './patrolRoutes.js';
import { computeVisionCone, pointInVision } from './raycastCones.js';
import { DETECTION, STATE, sightStrength, updateDetection } from './suspicionRecovery.js';
import { guardFootstep } from './footstepAcoustics.js';

const TURN_RATE = 4.2;
const SEARCH_SPEEDUP = 1.2;

export function createGuard(spec, id, level) {
  const route = buildRoute(spec);
  const order = routeOrder(route, spec.pingpong);
  const first = route[0];
  const next = route[order[1 % order.length]];
  const facing = spec.face !== undefined ? (spec.face * Math.PI) / 180 : first.look ?? Math.atan2(next.y - first.y, next.x - first.x);
  const guard = {
    id,
    type: spec.type,
    route,
    order,
    k: 0,
    x: first.x,
    y: first.y,
    facing,
    baseLook: facing,
    pauseT: first.pause,
    sweepPhase: id * 1.7,
    state: STATE.UNAWARE,
    suspicion: 0,
    peak: 0,
    alarm: 0,
    attention: null,
    marker: null,
    searchT: 0,
    searchDur: 1,
    arrived: false,
    needsPath: false,
    returning: false,
    path: [],
    stepAcc: 0,
    seesPlayer: false,
    noiseCd: 0,
    cone: [],
  };
  guard.cone = recastCone(guard, level);
  return guard;
}

export function recastCone(guard, level) {
  const arch = ARCHETYPES[guard.type];
  return computeVisionCone(guard.x, guard.y, guard.facing, arch.fov, arch.range, level.segments);
}

/** What this guard registers of the player right now: {strength, x, y} or null. */
export function sensePlayer(guard, session) {
  const p = session.player;
  const arch = ARCHETYPES[guard.type];
  const d = distance(guard.x, guard.y, p.x, p.y);
  const strength = sightStrength(d, arch.range, session.playerLit, !p.moving);
  if (strength <= 0) return null;
  if (strength < 3) {
    const reach = session.playerLit ? arch.range : arch.range * DETECTION.shadowReach;
    if (!pointInVision(guard.x, guard.y, guard.facing, arch.fov, reach, p.x, p.y, session.level.segments)) return null;
  }
  return { strength, x: p.x, y: p.y };
}

/** Walk toward (tx, ty); returns the distance actually moved. */
function walkToward(guard, tx, ty, speed, dt) {
  const d = distance(guard.x, guard.y, tx, ty);
  if (d < 0.01) return 0;
  const step = Math.min(d, speed * dt);
  guard.moveAngle = Math.atan2(ty - guard.y, tx - guard.x);
  guard.x += ((tx - guard.x) / d) * step;
  guard.y += ((ty - guard.y) / d) * step;
  return step;
}

/** Follow guard.path; returns distance moved, and sets guard.pathDone when it is used up. */
function followPath(guard, speed, dt) {
  let moved = 0;
  while (guard.path.length && moved === 0) {
    const p = guard.path[0];
    moved = walkToward(guard, p.x, p.y, speed, dt);
    if (distance(guard.x, guard.y, p.x, p.y) < 0.5) guard.path.shift();
  }
  guard.pathDone = guard.path.length === 0;
  return moved;
}

function patrol(guard, arch, dt) {
  const wp = guard.route[guard.order[guard.k]];
  if (guard.route.length === 1) {
    guard.baseLook = wp.look ?? guard.baseLook;
    const want = guard.baseLook + Math.sin(guard.sweepPhase) * (arch.sweep * 1.8);
    guard.facing = turnToward(guard.facing, want, TURN_RATE * dt);
    return 0;
  }
  if (guard.pauseT > 0) {
    guard.pauseT -= dt;
    if (wp.look !== null) guard.baseLook = wp.look;
    const want = guard.baseLook + Math.sin(guard.sweepPhase) * (arch.sweep * 1.8);
    guard.facing = turnToward(guard.facing, want, TURN_RATE * dt);
    if (guard.pauseT <= 0) guard.k = (guard.k + 1) % guard.order.length;
    return 0;
  }
  const moved = walkToward(guard, wp.x, wp.y, arch.speed, dt);
  if (moved > 0) {
    guard.baseLook = guard.moveAngle;
    const want = guard.moveAngle + Math.sin(guard.sweepPhase) * arch.sweep;
    guard.facing = turnToward(guard.facing, want, TURN_RATE * dt);
  }
  if (distance(guard.x, guard.y, wp.x, wp.y) < 0.5) {
    guard.pauseT = wp.pause;
    if (wp.pause <= 0) guard.k = (guard.k + 1) % guard.order.length;
  }
  return moved;
}

/**
 * One simulation step for one guard. `perceive` is false in the Level Atlas previews, where
 * guards patrol on a loop with nobody to find. Returns the detection event, if any.
 */
export function stepGuard(guard, session, dt, perceive = true) {
  const arch = ARCHETYPES[guard.type];
  const level = session.level;
  guard.sweepPhase += dt * 1.5;
  guard.noiseCd = Math.max(0, guard.noiseCd - dt);
  const sighting = perceive ? sensePlayer(guard, session) : null;
  guard.seesPlayer = !!sighting;
  const event = updateDetection(guard, sighting, dt);

  let moved = 0;
  if (guard.state === STATE.UNAWARE) {
    if (guard.returning) {
      if (guard.needsPath) {
        const wp = guard.route[guard.order[guard.k]];
        guard.path = findWalkPath(level, guard.x, guard.y, wp.x, wp.y) ?? [];
        guard.needsPath = false;
      }
      moved = followPath(guard, arch.speed, dt);
      if (moved > 0) guard.facing = turnToward(guard.facing, guard.moveAngle, TURN_RATE * dt);
      if (guard.pathDone) guard.returning = false;
    } else {
      moved = patrol(guard, arch, dt);
    }
  } else if (guard.state === STATE.SUSPICIOUS) {
    if (guard.attention) {
      const want = Math.atan2(guard.attention.y - guard.y, guard.attention.x - guard.x);
      guard.facing = turnToward(guard.facing, want, 2.4 * dt);
    }
  } else if (guard.state === STATE.SEARCHING) {
    if (guard.needsPath) {
      guard.path = findWalkPath(level, guard.x, guard.y, guard.marker.x, guard.marker.y) ?? [];
      guard.needsPath = false;
      guard.arrived = guard.path.length === 0;
    }
    if (!guard.arrived) {
      moved = followPath(guard, arch.speed * SEARCH_SPEEDUP, dt);
      if (moved > 0) guard.facing = turnToward(guard.facing, guard.moveAngle, TURN_RATE * 1.3 * dt);
      if (guard.pathDone) {
        guard.arrived = true;
        guard.baseLook = guard.facing;
      }
    } else {
      // Look around the marker: a slow wide scan.
      const want = guard.baseLook + Math.sin(guard.sweepPhase * 1.3) * 1.3;
      guard.facing = turnToward(guard.facing, want, 2.6 * dt);
    }
    if (sighting) {
      const want = Math.atan2(sighting.y - guard.y, sighting.x - guard.x);
      guard.facing = turnToward(guard.facing, want, 3.5 * dt);
    }
  } else if (guard.state === STATE.ALARM) {
    const p = session.player;
    guard.facing = turnToward(guard.facing, Math.atan2(p.y - guard.y, p.x - guard.x), 8 * dt);
  }

  if (moved > 0) {
    guard.stepAcc += moved;
    if (guard.stepAcc >= arch.stride) {
      guard.stepAcc = 0;
      guardFootstep(session, guard);
    }
  }
  guard.cone = recastCone(guard, level);
  return event;
}
