// Breadth-first search over the tile grid, used by guards walking to a LAST SEEN marker or a lure
// and back to their beat, and by the selftest to prove every exit is reachable. Diagonal steps
// never cut a wall corner; the result is string-pulled into a few straight legs.
import { TILE, hasClearCorridor } from './geometry.js';
import { tileCenter } from './levelLoader.js';

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** Tile path from (sx, sy) to (gx, gy) as [[tx, ty], ...], or null when unreachable. */
export function findTilePath(level, sx, sy, gx, gy) {
  const { cols, rows, isSolid } = level;
  if (isSolid(sx, sy) || isSolid(gx, gy)) return null;
  const prev = new Int32Array(cols * rows).fill(-1);
  const start = sy * cols + sx;
  const goal = gy * cols + gx;
  prev[start] = start;
  const queue = [start];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    if (cur === goal) break;
    const cx = cur % cols;
    const cy = (cur / cols) | 0;
    for (const [dx, dy] of STEPS) {
      const nx = cx + dx;
      const ny = cy + dy;
      if (isSolid(nx, ny)) continue;
      if (dx && dy && (isSolid(cx + dx, cy) || isSolid(cx, cy + dy))) continue;
      const n = ny * cols + nx;
      if (prev[n] !== -1) continue;
      prev[n] = cur;
      queue.push(n);
    }
  }
  if (prev[goal] === -1) return null;
  const path = [];
  for (let c = goal; c !== start; c = prev[c]) path.push([c % cols, (c / cols) | 0]);
  path.push([sx, sy]);
  return path.reverse();
}

/** Nearest open tile to a world point (the point's own tile when it is open). */
export function openTileNear(level, x, y) {
  const tx = Math.floor(x / TILE);
  const ty = Math.floor(y / TILE);
  if (!level.isSolid(tx, ty)) return [tx, ty];
  for (let r = 1; r < 4; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) if (!level.isSolid(tx + dx, ty + dy)) return [tx + dx, ty + dy];
  return [tx, ty];
}

/** World-space walking path between two points, string-pulled for a body of radius `radius`. */
export function findWalkPath(level, ax, ay, bx, by, radius = 10) {
  const [sx, sy] = openTileNear(level, ax, ay);
  const [gx, gy] = openTileNear(level, bx, by);
  const tiles = findTilePath(level, sx, sy, gx, gy);
  if (!tiles) return null;
  const pts = tiles.map(([tx, ty]) => ({ x: tileCenter(tx), y: tileCenter(ty) }));
  pts[pts.length - 1] = { x: bx, y: by };
  const out = [];
  let anchor = { x: ax, y: ay };
  let i = 0;
  while (i < pts.length) {
    let j = pts.length - 1;
    while (j > i && !hasClearCorridor(anchor.x, anchor.y, pts[j].x, pts[j].y, radius, level.segments)) j--;
    out.push(pts[j]);
    anchor = pts[j];
    i = j + 1;
  }
  return out;
}
