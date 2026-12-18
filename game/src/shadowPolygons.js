// Overhead lamps and the shadows cover casts. Each lamp's lit area is a 360-degree raycast
// polygon cut at its radius; behind every wall face the lamp shines on, a shadow quad is cast
// away from the lamp. A point is safe (in shadow) when no switched-on lamp reaches it unblocked.
import { TAU, castRay, distance, hasLineOfSight } from './geometry.js';

const LAMP_RAYS = 96;
/** Lamplight counts as "lit" only within this share of the radius; the soft rim beyond reads as dusk. */
export const LIT_CORE = 0.86;

/** The floor one lamp lights: an array of {x, y} around the lamp, stopped by every wall. */
export function computeLampPolygon(lamp, segments) {
  const angles = [];
  for (let i = 0; i < LAMP_RAYS; i++) angles.push((TAU * i) / LAMP_RAYS);
  for (const s of segments) {
    for (const [px, py] of [[s.x1, s.y1], [s.x2, s.y2]]) {
      if (distance(lamp.x, lamp.y, px, py) > lamp.r + 1) continue;
      const a = Math.atan2(py - lamp.y, px - lamp.x);
      angles.push(a - 0.0005, a, a + 0.0005);
    }
  }
  angles.sort((a, b) => ((a % TAU) + TAU) % TAU - (((b % TAU) + TAU) % TAU));
  return angles.map((a) => {
    const d = castRay(lamp.x, lamp.y, a, lamp.r, segments);
    return { x: lamp.x + Math.cos(a) * d, y: lamp.y + Math.sin(a) * d };
  });
}

/**
 * Shadow quads cast by cover: for each wall segment inside a lamp's reach whose face looks toward
 * the lamp, the quad from the segment out to beyond the lamp radius, directly away from the lamp.
 */
export function castShadowQuads(lamp, segments) {
  const quads = [];
  for (const s of segments) {
    const mx = (s.x1 + s.x2) / 2;
    const my = (s.y1 + s.y2) / 2;
    if (distance(lamp.x, lamp.y, mx, my) > lamp.r) continue;
    // Faces seen edge-on cast nothing.
    const nx = -(s.y2 - s.y1);
    const ny = s.x2 - s.x1;
    if (Math.abs(nx * (lamp.x - mx) + ny * (lamp.y - my)) < 1e-6) continue;
    const far = lamp.r * 1.6;
    const push = (px, py) => {
      const a = Math.atan2(py - lamp.y, px - lamp.x);
      return { x: lamp.x + Math.cos(a) * far, y: lamp.y + Math.sin(a) * far };
    };
    quads.push([{ x: s.x1, y: s.y1 }, { x: s.x2, y: s.y2 }, push(s.x2, s.y2), push(s.x1, s.y1)]);
  }
  return quads;
}

/** Is (x, y) lit by a switched-on lamp? `lampOn` is the session's on/off array, by lamp id. */
export function isPointLit(x, y, lamps, lampOn, segments) {
  for (const lamp of lamps) {
    if (!lampOn[lamp.id]) continue;
    if (distance(lamp.x, lamp.y, x, y) > lamp.r * LIT_CORE) continue;
    if (hasLineOfSight(lamp.x, lamp.y, x, y, segments)) return true;
  }
  return false;
}
