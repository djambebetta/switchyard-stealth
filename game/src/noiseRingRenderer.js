// Everything heard: footstep and noise rings (guard rings are drawn above the walls, so a guard
// can be tracked around a corner), brass lures in flight and landed, and the lure aim arc.
import { COLORS } from './palette.js';
import { lurePosition } from './lureGadget.js';

const TAU = Math.PI * 2;

export function drawRings(ctx, session) {
  for (const r of session.rings) {
    if (r.t < 0) continue;
    const k = r.t / r.life;
    const radius = 6 + (r.radius - 6) * Math.sqrt(k);
    ctx.globalAlpha = Math.max(0, 1 - k) * (r.kind === 'player' ? 0.7 : 0.9);
    ctx.strokeStyle = r.color;
    ctx.lineWidth = r.kind === 'lure' || r.kind === 'breaker' ? 3.5 : 2.5;
    ctx.beginPath();
    ctx.arc(r.x, r.y, radius, 0, TAU);
    ctx.stroke();
    if (r.kind === 'guard') {
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius * 0.6, 0, TAU);
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawLures(ctx, session, time) {
  for (const lure of session.lures) {
    const p = lurePosition(lure);
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 3, 6, 3, 0, 0, TAU);
    ctx.fill();
    const y = p.y - p.lift;
    ctx.save();
    ctx.translate(p.x, y);
    ctx.rotate(lure.landed ? 0.6 : time * 14);
    ctx.fillStyle = COLORS.brass;
    ctx.strokeStyle = '#3b2a0b';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const a = (i * TAU) / 6;
      ctx.lineTo(Math.cos(a) * 6.5, Math.sin(a) * 6.5);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#3b2a0b';
    ctx.beginPath();
    ctx.arc(0, 0, 2.2, 0, TAU);
    ctx.fill();
    ctx.restore();
  }
}

/** Dotted arc from the player to where a lure would land, with a landing ring. */
export function drawAimPreview(ctx, session, land) {
  const p = session.player;
  if (session.luresLeft <= 0) return;
  const mx = (p.x + land.x) / 2;
  const my = (p.y + land.y) / 2 - Math.hypot(land.x - p.x, land.y - p.y) * 0.25;
  ctx.setLineDash([3, 6]);
  ctx.strokeStyle = 'rgba(214, 164, 64, 0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x, p.y);
  ctx.quadraticCurveTo(mx, my, land.x, land.y);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(land.x, land.y, 9, 0, TAU);
  ctx.stroke();
}
