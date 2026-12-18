// Footsteps and every other noise. Guards leave a pulsing ring at each stride (drawn above the
// walls, so you can track a guard around a corner); the player leaves rings when walking and none
// when sneaking. Noises are queued as sound events and delivered to the guards that can hear them.
import { distance, hasLineOfSight } from './geometry.js';
import { ARCHETYPES } from './patrolRoutes.js';
import { hearNoise } from './suspicionRecovery.js';

export const PLAYER_STRIDE = 34;
export const PLAYER_STEP_NOISE = 96;
/** Hearing through walls is muffled to this share of the normal range. */
export const WALL_MUFFLE = 0.62;

/** Add a visible ring: kind is guard, player, lure or breaker; delay lets lure rings ripple. */
export function emitRing(session, x, y, radius, kind, color, delay = 0) {
  session.rings.push({ x, y, radius, kind, color, t: -delay, life: kind === 'lure' ? 1.3 : 0.95 });
}

/** Queue a sound guards may hear this step. */
export function emitSound(session, x, y, radius, kind) {
  session.sounds.push({ x, y, radius, kind });
}

/** A guard's stride: ring + audio cue. Called by guardAi.js as the guard walks. */
export function guardFootstep(session, guard) {
  const arch = ARCHETYPES[guard.type];
  emitRing(session, guard.x, guard.y, arch.stepRing, 'guard', arch.color);
  session.cues.push({ kind: 'guardStep', x: guard.x, y: guard.y, type: guard.type });
}

/** Player strides: loud when walking, silent when sneaking. */
export function trackPlayerFootsteps(session, moved) {
  const p = session.player;
  if (p.sneaking || moved <= 0) return;
  p.stepAcc += moved;
  if (p.stepAcc < PLAYER_STRIDE) return;
  p.stepAcc = 0;
  emitRing(session, p.x, p.y, PLAYER_STEP_NOISE, 'player', '#22d3ee');
  emitSound(session, p.x, p.y, PLAYER_STEP_NOISE, 'step');
  session.cues.push({ kind: 'playerStep' });
}

/** Deliver this step's queued sounds to every guard in earshot; returns [{guard, event, sound}]. */
export function deliverSounds(session) {
  const results = [];
  for (const sound of session.sounds) {
    for (const g of session.guards) {
      const arch = ARCHETYPES[g.type];
      let reach = sound.radius * arch.hearing;
      if (!hasLineOfSight(sound.x, sound.y, g.x, g.y, session.level.segments)) reach *= WALL_MUFFLE;
      if (distance(sound.x, sound.y, g.x, g.y) > reach) continue;
      const event = hearNoise(g, sound.x, sound.y, sound.kind, g.type === 'listener');
      if (event) results.push({ guard: g, event, sound });
    }
  }
  session.sounds.length = 0;
  return results;
}

/** Age the visible rings and drop finished ones. */
export function stepRings(session, dt) {
  for (const r of session.rings) r.t += dt;
  session.rings = session.rings.filter((r) => r.t < r.life);
}
