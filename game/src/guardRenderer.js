// Guard bodies, seen from above: shoulders filled in the archetype colour with a white rim (so a
// guard pops against dark cover and indigo shadow even at thumbnail size), a flashlight on the
// facing side, Listener ear-cups, and a lettered role badge (P / S / L) at the guard's hip.
import { COLORS, font } from './palette.js';
import { ARCHETYPES } from './patrolRoutes.js';

const TAU = Math.PI * 2;
const BODY_SCALE = 1.55;
const BADGE = { dx: -20, dy: 20, r: 10 };

export function drawGuards(ctx, session) {
  for (const g of session.guards) {
    const arch = ARCHETYPES[g.type];
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.scale(BODY_SCALE, BODY_SCALE);
    // Drop shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 13, 10, 0, 0, TAU);
    ctx.fill();
    ctx.rotate(g.facing);
    // Shoulders in the archetype colour, white rim.
    ctx.fillStyle = arch.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5 / BODY_SCALE;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 14, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    // Darker shoulder caps give the body some form.
    ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(-1, s * 9.5, 4, 0, TAU);
      ctx.fill();
    }
    // Flashlight emitter.
    ctx.fillStyle = '#fde68a';
    ctx.strokeStyle = COLORS.guardOutline;
    ctx.lineWidth = 1;
    ctx.fillRect(8, -3, 6, 6);
    ctx.strokeRect(8, -3, 6, 6);
    // Head.
    ctx.fillStyle = '#2a2f3d';
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(1, 0, 6, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (g.type === 'listener') {
      ctx.strokeStyle = '#f5f3ff';
      ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(1, s * 6, 3.5, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Role badge.
    const bx = g.x + BADGE.dx;
    const by = g.y + BADGE.dy;
    ctx.fillStyle = arch.color;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(bx, by, BADGE.r, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = font(13, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(arch.badge, bx, by + 0.5);
    ctx.textBaseline = 'alphabetic';
  }
}
