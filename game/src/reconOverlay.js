// Tactical Recon (TAB): the game pauses, the vault dims, and every patrol route is drawn bold
// with its direction, waypoint pauses and full lap time, so a patient player can plan a window.
import { COLORS, font } from './palette.js';
import { ARCHETYPES, lapSeconds, routeLegs } from './patrolRoutes.js';
import { drawPatrolTracks } from './worldRenderer.js';
import { roundRect } from './uiPrimitives.js';

function arrowHead(ctx, x, y, a, size) {
  ctx.beginPath();
  ctx.moveTo(x + Math.cos(a) * size, y + Math.sin(a) * size);
  ctx.lineTo(x + Math.cos(a + 2.5) * size, y + Math.sin(a + 2.5) * size);
  ctx.lineTo(x + Math.cos(a - 2.5) * size, y + Math.sin(a - 2.5) * size);
  ctx.closePath();
  ctx.fill();
}

/** Draw the recon layer over an already drawn scene, in screen space. */
export function drawRecon(ctx, session, view) {
  const { level } = session;
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);
  ctx.fillStyle = 'rgba(6, 10, 24, 0.5)';
  ctx.fillRect(0, 0, level.width, level.height);
  drawPatrolTracks(ctx, session, true, true);
  for (const g of session.guards) {
    const arch = ARCHETYPES[g.type];
    ctx.fillStyle = arch.color;
    for (const [a, b] of routeLegs(g.route, g.order)) {
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      arrowHead(ctx, mx, my, Math.atan2(b.y - a.y, b.x - a.x), 9);
    }
    const lap = g.route.length > 1 ? `LAP ${lapSeconds(g.route, g.order, arch.speed).toFixed(1)}s` : 'POSTED · SWEEPS';
    const label = `${arch.label} · ${lap}`;
    ctx.font = font(13, 800);
    const w = ctx.measureText(label).width + 14;
    const lx = Math.min(level.width - w - 4, Math.max(4, g.x - w / 2));
    const ly = Math.max(4, g.y - 48);
    roundRect(ctx, lx, ly, w, 20, 6);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fill();
    ctx.strokeStyle = arch.color;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = COLORS.text;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, lx + 7, ly + 10.5);
    ctx.textBaseline = 'alphabetic';
  }
  ctx.restore();
  // Header tag.
  const tag = 'RECON · PAUSED — routes, pauses and lap times';
  ctx.font = font(16, 900);
  const w = ctx.measureText(tag).width + 24;
  roundRect(ctx, view.ox + 10, view.oy + 10, w, 30, 8);
  ctx.fillStyle = 'rgba(214, 164, 64, 0.95)';
  ctx.fill();
  ctx.fillStyle = '#1c1405';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(tag, view.ox + 22, view.oy + 26);
  ctx.textBaseline = 'alphabetic';
}
