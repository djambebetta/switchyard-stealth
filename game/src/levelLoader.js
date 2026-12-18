// Turns a vault blueprint from levelCatalog.js (an ASCII floor plan plus lamp, breaker and guard
// lists) into the level the simulation runs: solid tiles, merged wall rectangles for drawing,
// the exact wall edge segments every ray is cast against, the spawn, the exit pad and the lamps.
import { TILE } from './geometry.js';

export const LEVEL_COLS = 36;
export const LEVEL_ROWS = 18;

/** Normalise the ASCII plan: pad or trim each row to LEVEL_COLS and force a solid outer border. */
function normalisePlan(rows) {
  const out = [];
  for (let y = 0; y < LEVEL_ROWS; y++) {
    let row = (rows[y] ?? '').padEnd(LEVEL_COLS, '.').slice(0, LEVEL_COLS).split('');
    if (y === 0 || y === LEVEL_ROWS - 1) row = row.map(() => '#');
    row[0] = '#';
    row[LEVEL_COLS - 1] = '#';
    out.push(row);
  }
  return out;
}

/** Wall edges between solid and open tiles, merged into the longest straight runs. */
export function buildWallSegments(isSolid, cols, rows) {
  const segments = [];
  for (let y = 0; y <= rows; y++) {
    let start = -1;
    for (let x = 0; x <= cols; x++) {
      const edge = x < cols && isSolid(x, y - 1) !== isSolid(x, y);
      if (edge && start < 0) start = x;
      if (!edge && start >= 0) {
        segments.push({ x1: start * TILE, y1: y * TILE, x2: x * TILE, y2: y * TILE });
        start = -1;
      }
    }
  }
  for (let x = 0; x <= cols; x++) {
    let start = -1;
    for (let y = 0; y <= rows; y++) {
      const edge = y < rows && isSolid(x - 1, y) !== isSolid(x, y);
      if (edge && start < 0) start = y;
      if (!edge && start >= 0) {
        segments.push({ x1: x * TILE, y1: start * TILE, x2: x * TILE, y2: y * TILE });
        start = -1;
      }
    }
  }
  return segments;
}

/** Greedy merge of solid tiles into rectangles, so each block of cover draws as one bevelled slab. */
export function buildWallRects(isSolid, cols, rows) {
  const used = new Set();
  const rects = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if (!isSolid(x, y) || used.has(y * cols + x)) continue;
      let w = 1;
      while (x + w < cols && isSolid(x + w, y) && !used.has(y * cols + x + w)) w++;
      let h = 1;
      grow: while (y + h < rows) {
        for (let i = 0; i < w; i++) if (!isSolid(x + i, y + h) || used.has((y + h) * cols + x + i)) break grow;
        h++;
      }
      for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) used.add((y + j) * cols + x + i);
      const border = x === 0 || y === 0 || x + w === cols || y + h === rows;
      rects.push({ x: x * TILE, y: y * TILE, w: w * TILE, h: h * TILE, border });
    }
  }
  return rects;
}

/** Which side of a breaker tile its wall is on, so the switch box is drawn mounted to it. */
function wallSideOf(isSolid, tx, ty) {
  if (isSolid(tx, ty - 1)) return 'up';
  if (isSolid(tx, ty + 1)) return 'down';
  if (isSolid(tx - 1, ty)) return 'left';
  if (isSolid(tx + 1, ty)) return 'right';
  return 'up';
}

export const tileCenter = (t) => t * TILE + TILE / 2;

export function loadLevel(blueprint, index) {
  const plan = normalisePlan(blueprint.plan);
  const isSolid = (tx, ty) => tx < 0 || ty < 0 || tx >= LEVEL_COLS || ty >= LEVEL_ROWS || plan[ty][tx] === '#';
  let spawn = { x: TILE * 2, y: TILE * 2 };
  const exitTiles = [];
  const breakerTiles = [];
  for (let y = 0; y < LEVEL_ROWS; y++) {
    for (let x = 0; x < LEVEL_COLS; x++) {
      const c = plan[y][x];
      if (c === 'P') spawn = { x: tileCenter(x), y: tileCenter(y) };
      else if (c === 'X') exitTiles.push([x, y]);
      else if (c === 'B') breakerTiles.push([x, y]);
    }
  }
  const xs = exitTiles.map((t) => t[0]);
  const ys = exitTiles.map((t) => t[1]);
  const exit = exitTiles.length
    ? { x: Math.min(...xs) * TILE, y: Math.min(...ys) * TILE, w: (Math.max(...xs) - Math.min(...xs) + 1) * TILE, h: (Math.max(...ys) - Math.min(...ys) + 1) * TILE }
    : { x: (LEVEL_COLS - 3) * TILE, y: (LEVEL_ROWS - 3) * TILE, w: TILE, h: TILE };

  const lamps = blueprint.lamps.map(([x, y, r], id) => ({ id, x: x * TILE + TILE / 2, y: y * TILE + TILE / 2, r: r * TILE }));
  const breakers = breakerTiles.map(([tx, ty], id) => ({
    id,
    tx,
    ty,
    x: tileCenter(tx),
    y: tileCenter(ty),
    side: wallSideOf(isSolid, tx, ty),
    lamps: blueprint.breakers[id] ?? [],
  }));

  return {
    index,
    name: blueprint.name,
    tip: blueprint.tip,
    cols: LEVEL_COLS,
    rows: LEVEL_ROWS,
    width: LEVEL_COLS * TILE,
    height: LEVEL_ROWS * TILE,
    plan,
    isSolid,
    segments: buildWallSegments(isSolid, LEVEL_COLS, LEVEL_ROWS),
    wallRects: buildWallRects(isSolid, LEVEL_COLS, LEVEL_ROWS),
    spawn,
    exit,
    lamps,
    breakers,
    guardSpecs: blueprint.guards,
    lures: blueprint.lures ?? 2,
  };
}
