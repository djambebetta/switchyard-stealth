// Guard vision cones as exact 2D raycast polygons. Rays fan across the field of view and, on top
// of an even fan, three rays are aimed at every wall corner in range (just left, at, just right),
// so each cone edge stops dead on the wall face that blocks it: a cone never passes through cover.
import { angleDelta, castRay, distance, hasLineOfSight } from './geometry.js';

const FAN_RAYS = 56;
const CORNER_NUDGE = 0.0006;

/**
 * The visible region of a viewer at (x, y) facing `facing` with field of view `fov` and reach
 * `range`: an array of {x, y} points, the viewer first, ordered by angle.
 */
export function computeVisionCone(x, y, facing, fov, range, segments) {
  const half = fov / 2;
  const angles = [];
  for (let i = 0; i <= FAN_RAYS; i++) angles.push(-half + (fov * i) / FAN_RAYS);
  for (let i = 0; i < segments.length; i++) {
    const s = segments[i];
    for (const [px, py] of [[s.x1, s.y1], [s.x2, s.y2]]) {
      if (distance(x, y, px, py) > range + 1) continue;
      const rel = angleDelta(facing, Math.atan2(py - y, px - x));
      for (const a of [rel - CORNER_NUDGE, rel, rel + CORNER_NUDGE]) if (a > -half && a < half) angles.push(a);
    }
  }
  angles.sort((a, b) => a - b);
  const poly = [{ x, y }];
  let prev = -Infinity;
  for (const rel of angles) {
    if (rel - prev < 1e-7) continue;
    prev = rel;
    const a = facing + rel;
    const d = castRay(x, y, a, range, segments);
    poly.push({ x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, a });
  }
  return poly;
}

/**
 * Can this viewer see the point? Inside the reach and the field of view, with nothing opaque in
 * between. The same test the cone polygon draws, so what the player sees is what the guard sees.
 */
export function pointInVision(x, y, facing, fov, range, px, py, segments) {
  const d = distance(x, y, px, py);
  if (d > range) return false;
  if (Math.abs(angleDelta(facing, Math.atan2(py - y, px - x))) > fov / 2) return false;
  return hasLineOfSight(x, y, px, py, segments);
}
