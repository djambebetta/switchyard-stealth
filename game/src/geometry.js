// Plain 2D geometry shared by the simulation and the renderer: ray/segment intersection,
// line-of-sight tests and small angle helpers. No DOM, so the selftest imports it directly.

export const TILE = 32;
export const TAU = Math.PI * 2;

/** Distance along a ray (origin o, direction d, any length) to a wall segment, or Infinity. */
export function raySegmentDistance(ox, oy, dx, dy, s) {
  const sx = s.x2 - s.x1;
  const sy = s.y2 - s.y1;
  const denom = dx * sy - dy * sx;
  if (Math.abs(denom) < 1e-12) return Infinity;
  const qx = s.x1 - ox;
  const qy = s.y1 - oy;
  const t = (qx * sy - qy * sx) / denom;
  const u = (qx * dy - qy * dx) / denom;
  if (t >= 0 && u >= -1e-9 && u <= 1 + 1e-9) return t;
  return Infinity;
}

/** Cast one ray at `angle` from (ox, oy): how far it travels before a wall stops it, capped at maxDist. */
export function castRay(ox, oy, angle, maxDist, segments) {
  const dx = Math.cos(angle);
  const dy = Math.sin(angle);
  let best = maxDist;
  for (let i = 0; i < segments.length; i++) {
    const t = raySegmentDistance(ox, oy, dx, dy, segments[i]);
    if (t < best) best = t;
  }
  return best;
}

/** True when nothing opaque stands between a and b. */
export function hasLineOfSight(ax, ay, bx, by, segments) {
  const dx = bx - ax;
  const dy = by - ay;
  for (let i = 0; i < segments.length; i++) {
    const t = raySegmentDistance(ax, ay, dx, dy, segments[i]);
    if (t < 1 - 1e-6) return false;
  }
  return true;
}

/** Line of sight for a body of radius r: the centre line and two offset rails must all be clear. */
export function hasClearCorridor(ax, ay, bx, by, r, segments) {
  const len = Math.hypot(bx - ax, by - ay) || 1;
  const nx = (-(by - ay) / len) * r;
  const ny = ((bx - ax) / len) * r;
  return (
    hasLineOfSight(ax, ay, bx, by, segments) &&
    hasLineOfSight(ax + nx, ay + ny, bx + nx, by + ny, segments) &&
    hasLineOfSight(ax - nx, ay - ny, bx - nx, by - ny, segments)
  );
}

/** Signed smallest difference b - a, in (-PI, PI]. */
export function angleDelta(a, b) {
  let d = (b - a) % TAU;
  if (d > Math.PI) d -= TAU;
  if (d <= -Math.PI) d += TAU;
  return d;
}

/** Rotate angle `from` toward `to` by at most `step` radians. */
export function turnToward(from, to, step) {
  const d = angleDelta(from, to);
  if (Math.abs(d) <= step) return to;
  return from + Math.sign(d) * step;
}

export function distance(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

export function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export function pointInRect(x, y, r) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

/** Even-odd point-in-polygon for an array of {x, y}. */
export function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}
