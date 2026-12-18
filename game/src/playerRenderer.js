// The player: a bright cyan arrowhead with a white outer stroke and a permanent soft cyan halo,
// so it reads at any size. Standing in shadow adds a pulsing "hidden" ring; sneaking adds a dotted
// ring. The body colour never changes: the rings carry the state.
import { COLORS } from './palette.js';

const TAU = Math.PI * 2;
const BODY_SCALE = 1.6;

function bodyPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-8, 10);
  ctx.quadraticCurveTo(-12, 0, -8, -10);
  ctx.closePath();
}

export function drawPlayer(ctx, session, time) {
  const p = session.player;
  const hidden = !session.playerLit;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(BODY_SCALE, BODY_SCALE);
  ctx.fillStyle = COLORS.playerHalo;
  ctx.beginPath();
  ctx.arc(0, 0, 22, 0, TAU);
  ctx.fill();
  if (hidden) {
    ctx.strokeStyle = `rgba(165, 243, 252, ${0.6 + 0.3 * Math.sin(time * 4)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 16, 0, TAU);
    ctx.stroke();
  }
  if (p.sneaking) {
    ctx.setLineDash([2, 4]);
    ctx.strokeStyle = 'rgba(224, 250, 255, 0.95)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 20, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.rotate(p.facing);
  ctx.lineJoin = 'round';
  // 3 px of white outside the dark outline (widths are in body units, hence / scale).
  bodyPath(ctx);
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = (2 * 3 + 2.5) / BODY_SCALE;
  ctx.stroke();
  ctx.fillStyle = COLORS.player;
  ctx.fill();
  ctx.strokeStyle = COLORS.playerOutline;
  ctx.lineWidth = 2.5 / BODY_SCALE;
  ctx.stroke();
  ctx.fillStyle = '#0b3b46';
  ctx.beginPath();
  ctx.arc(1, 0, 4.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}
