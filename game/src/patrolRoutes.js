// The three guard archetypes and their learnable patrol routes. A route is a list of tile
// waypoints, each with an optional pause (seconds) and a look direction held while paused, walked
// as a loop or back and forth. Routes are fixed, so a patient player can learn their timing.
import { distance } from './geometry.js';
import { tileCenter } from './levelLoader.js';

export const ARCHETYPES = {
  patrolman: {
    label: 'PATROLMAN',
    badge: 'P',
    speed: 64,
    fov: (72 * Math.PI) / 180,
    range: 240,
    hearing: 1.0,
    sweep: 0.12,
    stride: 30,
    stepRing: 74,
    color: '#c0392b',
  },
  sweeper: {
    label: 'SWEEPER',
    badge: 'S',
    speed: 46,
    fov: (104 * Math.PI) / 180,
    range: 196,
    hearing: 0.9,
    sweep: 0.55,
    stride: 26,
    stepRing: 62,
    color: '#b7791f',
  },
  listener: {
    label: 'LISTENER',
    badge: 'L',
    speed: 54,
    fov: (56 * Math.PI) / 180,
    range: 176,
    hearing: 2.1,
    sweep: 0.2,
    stride: 28,
    stepRing: 54,
    color: '#7c3aed',
  },
};

/** World-space waypoints from a guard spec: {x, y, pause, look} where look is radians or null. */
export function buildRoute(spec) {
  return spec.route.map(([tx, ty, pause = 0, lookDeg = null]) => ({
    x: tileCenter(tx),
    y: tileCenter(ty),
    pause,
    look: lookDeg === null ? null : (lookDeg * Math.PI) / 180,
  }));
}

/** The order waypoints are visited in: a loop, or there-and-back when spec.pingpong is set. */
export function routeOrder(route, pingpong) {
  const order = route.map((_, i) => i);
  if (pingpong && route.length > 2) for (let i = route.length - 2; i > 0; i--) order.push(i);
  return order;
}

/** Seconds one full patrol lap takes: walking time plus every pause. Shown on the Recon overlay. */
export function lapSeconds(route, order, speed) {
  let total = 0;
  for (let k = 0; k < order.length; k++) {
    const a = route[order[k]];
    const b = route[order[(k + 1) % order.length]];
    total += distance(a.x, a.y, b.x, b.y) / speed + a.pause;
  }
  return total;
}

/** Every straight leg of a route, for the dotted patrol tracks and the selftest's wall check. */
export function routeLegs(route, order) {
  const legs = [];
  for (let k = 0; k < order.length; k++) {
    const a = route[order[k]];
    const b = route[order[(k + 1) % order.length]];
    if (a !== b) legs.push([a, b]);
  }
  return legs;
}
