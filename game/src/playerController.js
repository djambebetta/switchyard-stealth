// The player's body: walking or sneaking with tile collision (slides along walls), and whether
// the floor beneath is lit or in safe shadow.
import { TILE } from './geometry.js';

export const PLAYER_RADIUS = 9;
export const WALK_SPEED = 122;
export const SNEAK_SPEED = 62;

export function createPlayer(spawn) {
  return { x: spawn.x, y: spawn.y, r: PLAYER_RADIUS, facing: 0, sneaking: false, moving: false, stepAcc: 0 };
}

/** Does a circle at (x, y) overlap any solid tile? */
export function bodyHitsWall(level, x, y, r) {
  const x0 = Math.floor((x - r) / TILE);
  const x1 = Math.floor((x + r) / TILE);
  const y0 = Math.floor((y - r) / TILE);
  const y1 = Math.floor((y + r) / TILE);
  for (let ty = y0; ty <= y1; ty++) {
    for (let tx = x0; tx <= x1; tx++) {
      if (!level.isSolid(tx, ty)) continue;
      const cx = Math.max(tx * TILE, Math.min(x, tx * TILE + TILE));
      const cy = Math.max(ty * TILE, Math.min(y, ty * TILE + TILE));
      if ((x - cx) ** 2 + (y - cy) ** 2 < r * r) return true;
    }
  }
  return false;
}

/** Move by input {moveX, moveY, sneak}; returns the distance actually travelled. */
export function movePlayer(session, input, dt) {
  const p = session.player;
  const level = session.level;
  let mx = input.moveX;
  let my = input.moveY;
  const len = Math.hypot(mx, my);
  p.sneaking = !!input.sneak;
  if (len < 0.01) {
    p.moving = false;
    return 0;
  }
  mx /= len;
  my /= len;
  p.facing = Math.atan2(my, mx);
  const speed = p.sneaking ? SNEAK_SPEED : WALK_SPEED;
  const sx = p.x;
  const sy = p.y;
  // Sub-steps keep fast frames from tunnelling into a corner.
  const steps = 3;
  for (let i = 0; i < steps; i++) {
    const nx = p.x + (mx * speed * dt) / steps;
    if (!bodyHitsWall(level, nx, p.y, p.r)) p.x = nx;
    const ny = p.y + (my * speed * dt) / steps;
    if (!bodyHitsWall(level, p.x, ny, p.r)) p.y = ny;
  }
  const moved = Math.hypot(p.x - sx, p.y - sy);
  p.moving = moved > 0.01;
  return moved;
}
