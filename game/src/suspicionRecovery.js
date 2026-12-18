// The four-stage detection model and its way back down. UNAWARE -> SUSPICIOUS (a "?" meter fills
// while the guard can see you, and drains when you break line of sight: a near miss) ->
// SEARCHING (the guard walks to a LAST SEEN marker; stay hidden and its countdown runs out, the
// guard gives up and walks back to its beat: full recovery) -> ALARM (seen again while searching:
// caught). Pure functions on a guard record; guardAi.js moves the body.

export const STATE = Object.freeze({
  UNAWARE: 'UNAWARE',
  SUSPICIOUS: 'SUSPICIOUS',
  SEARCHING: 'SEARCHING',
  ALARM: 'ALARM',
});

export const DETECTION = Object.freeze({
  fillPerSecond: 0.95, // suspicion gained per second at strength 1
  drainPerSecond: 0.34, // suspicion lost per second out of sight
  searchSeconds: 6.5, // the LAST SEEN countdown
  alarmFillPerSecond: 1.35, // a searching guard confirms you this fast
  alarmDrainPerSecond: 0.7,
  nearMissPeak: 0.45, // a suspicion peak at least this high, then calm again, is a near miss
  shadowReach: 0.36, // share of a guard's sight range that still sees into shadow
  bumpDistance: 24, // walking into a guard is always noticed
  noiseCooldown: 1, // seconds before a non-Listener's suspicion can rise again from footsteps
});

/**
 * How strongly a guard registers the player this step, or 0 when it cannot see them.
 * Lit and close is strongest; deep in shadow a guard only notices at arm's length.
 */
export function sightStrength(dist, range, lit, still) {
  if (dist < DETECTION.bumpDistance) return 3;
  const reach = lit ? range : range * DETECTION.shadowReach;
  if (dist > reach) return 0;
  const closeness = 1 - dist / reach;
  let s = lit ? 0.6 + 1.25 * closeness : 0.45 + 0.9 * closeness;
  if (still && !lit) s *= 0.6;
  return s;
}

/** Put a guard into SEARCHING toward (x, y). kind labels the marker: LAST SEEN, HEARD or NOISE. */
export function startSearch(guard, x, y, kind) {
  guard.state = STATE.SEARCHING;
  guard.marker = { x, y, kind };
  guard.searchT = DETECTION.searchSeconds;
  guard.searchDur = DETECTION.searchSeconds;
  guard.alarm = 0;
  guard.arrived = false;
  guard.needsPath = true;
  guard.suspicion = 1;
}

/**
 * Advance a guard's detection by one step. `sighting` is {strength, x, y} or null.
 * Returns the event that happened, if any: suspicious, spotted, nearMiss, calm, recovered, alarm.
 */
export function updateDetection(guard, sighting, dt) {
  if (guard.state === STATE.ALARM) return null;
  if (guard.state === STATE.UNAWARE || guard.state === STATE.SUSPICIOUS) {
    if (sighting) {
      const wasUnaware = guard.state === STATE.UNAWARE;
      guard.state = STATE.SUSPICIOUS;
      guard.suspicion = Math.min(1, guard.suspicion + dt * DETECTION.fillPerSecond * sighting.strength);
      guard.peak = Math.max(guard.peak, guard.suspicion);
      guard.attention = { x: sighting.x, y: sighting.y };
      if (guard.suspicion >= 1) {
        startSearch(guard, sighting.x, sighting.y, 'LAST SEEN');
        guard.peak = 0;
        return 'spotted';
      }
      return wasUnaware ? 'suspicious' : null;
    }
    if (guard.state === STATE.SUSPICIOUS) {
      guard.suspicion -= dt * DETECTION.drainPerSecond;
      if (guard.suspicion <= 0) {
        const peak = guard.peak;
        guard.state = STATE.UNAWARE;
        guard.suspicion = 0;
        guard.peak = 0;
        guard.attention = null;
        return peak >= DETECTION.nearMissPeak ? 'nearMiss' : 'calm';
      }
    }
    return null;
  }
  // SEARCHING
  if (sighting) {
    // A guard checking out a noise that glimpses the player has *spotted* them: a fresh LAST SEEN
    // search with an empty alarm meter (an alert, and the same grace as any first sighting).
    if (guard.marker?.kind !== 'LAST SEEN') {
      startSearch(guard, sighting.x, sighting.y, 'LAST SEEN');
      return 'spotted';
    }
    guard.alarm = Math.min(1, guard.alarm + dt * DETECTION.alarmFillPerSecond * sighting.strength);
    guard.marker = { x: sighting.x, y: sighting.y, kind: 'LAST SEEN' };
    guard.searchT = guard.searchDur;
    guard.needsPath = true;
    if (guard.alarm >= 1) {
      guard.state = STATE.ALARM;
      return 'alarm';
    }
    return null;
  }
  guard.alarm = Math.max(0, guard.alarm - dt * DETECTION.alarmDrainPerSecond);
  guard.searchT -= dt * (guard.arrived ? 1 : 0.5);
  if (guard.searchT <= 0) {
    guard.state = STATE.UNAWARE;
    guard.suspicion = 0;
    guard.alarm = 0;
    guard.marker = null;
    guard.returning = true;
    guard.needsPath = true;
    return 'recovered';
  }
  return null;
}

/**
 * A sound reached this guard. Lures and breaker clunks send it to investigate; player footsteps
 * make a Listener search at once and raise the others' suspicion.
 * Returns 'investigate', 'heard', 'suspicious' or null.
 */
export function hearNoise(guard, x, y, kind, isListener) {
  if (guard.state === STATE.ALARM) return null;
  if (guard.state === STATE.SEARCHING && guard.marker && guard.marker.kind === 'LAST SEEN') return null;
  if (kind === 'lure' || kind === 'breaker') {
    startSearch(guard, x, y, 'NOISE');
    return 'investigate';
  }
  if (isListener) {
    if (guard.state === STATE.SEARCHING) {
      guard.marker = { x, y, kind: 'HEARD' };
      guard.searchT = guard.searchDur;
      guard.needsPath = true;
      return null;
    }
    startSearch(guard, x, y, 'HEARD');
    return 'heard';
  }
  if (guard.state === STATE.SEARCHING) return null;
  // Footsteps nag a Patrolman or Sweeper at most once a second, so circling in earshot cannot
  // pin a guard in SUSPICIOUS forever.
  if ((guard.noiseCd ?? 0) > 0) return null;
  guard.noiseCd = DETECTION.noiseCooldown;
  const wasUnaware = guard.state === STATE.UNAWARE;
  guard.state = STATE.SUSPICIOUS;
  guard.suspicion = Math.min(0.95, guard.suspicion + 0.3);
  guard.peak = Math.max(guard.peak, guard.suspicion);
  guard.attention = { x, y };
  return wasUnaware ? 'suspicious' : null;
}
