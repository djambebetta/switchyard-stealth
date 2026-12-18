// What guards are thinking, drawn over their heads: the "?" suspicion meter, "?!" with its alarm
// arc while searching, "!" at alarm; the LAST SEEN / NOISE / HEARD search marker with its
// countdown ring; and floating words (NEAR MISS!, WHAT WAS THAT?) that ride above their guard.
import { COLORS, font } from './palette.js';

const TAU = Math.PI * 2;
const FLOAT_MARGIN = 60;

/** "?" meter over a suspicious guard; "?!" with alarm arc when searching; "!" at alarm. */
export function drawAlertMeters(ctx, session) {
  for (const g of session.guards) {
    if (g.state === 'UNAWARE') continue;
    const x = g.x;
    const y = g.y - 34;
    const r = 12;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.beginPath();
    ctx.arc(x, y, r + 3, 0, TAU);
    ctx.fill();
    let amount = g.suspicion;
    let color = '#fb923c';
    let glyph = '?';
    if (g.state === 'SEARCHING') {
      amount = g.alarm;
      color = '#ef4444';
      glyph = '?!';
      ctx.strokeStyle = 'rgba(251, 146, 60, 0.9)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, r + 1, 0, TAU);
      ctx.stroke();
    } else if (g.state === 'ALARM') {
      amount = 1;
      color = '#ef4444';
      glyph = '!';
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.18)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, TAU);
    ctx.stroke();
    if (amount > 0) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(x, y, r, -Math.PI / 2, -Math.PI / 2 + TAU * amount);
      ctx.stroke();
    }
    ctx.fillStyle = g.state === 'SUSPICIOUS' ? '#fdba74' : '#fecaca';
    ctx.font = font(glyph.length > 1 ? 12 : 16, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(glyph, x, y + 1);
    ctx.textBaseline = 'alphabetic';
  }
}

/** Glowing diamond where a searching guard is headed, with its countdown ring. */
export function drawSearchMarkers(ctx, session, time) {
  for (const g of session.guards) {
    if (g.state !== 'SEARCHING' || !g.marker) continue;
    const m = g.marker;
    const noise = m.kind === 'NOISE';
    const color = noise ? COLORS.noise : COLORS.marker;
    ctx.setLineDash([5, 5]);
    ctx.strokeStyle = noise ? 'rgba(252, 211, 77, 0.8)' : 'rgba(251, 146, 60, 0.85)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(g.x, g.y);
    ctx.lineTo(m.x, m.y);
    ctx.stroke();
    ctx.setLineDash([]);
    const s = 10 + Math.sin(time * 6) * 1.5;
    ctx.fillStyle = noise ? 'rgba(252, 211, 77, 0.3)' : 'rgba(251, 146, 60, 0.32)';
    ctx.beginPath();
    ctx.arc(m.x, m.y, 26, 0, TAU);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.strokeStyle = '#1f1307';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(m.x, m.y - s);
    ctx.lineTo(m.x + s, m.y);
    ctx.lineTo(m.x, m.y + s);
    ctx.lineTo(m.x - s, m.y);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Countdown ring: the search gives up when it empties.
    const k = Math.max(0, g.searchT / g.searchDur);
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.5)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 20, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = color;
    ctx.beginPath();
    ctx.arc(m.x, m.y, 20, -Math.PI / 2, -Math.PI / 2 + TAU * k);
    ctx.stroke();
    const label = `${m.kind} ${g.searchT.toFixed(1)}s`;
    ctx.font = font(13, 800);
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#111827';
    ctx.strokeText(label, m.x, m.y - 28);
    ctx.fillStyle = color;
    ctx.fillText(label, m.x, m.y - 28);
  }
}

/** Circles a floating word must not cover: other guards' bodies, role badges and meters. */
function blockers(session, self) {
  const list = [];
  for (const g of session.guards) {
    if (g === self) continue;
    list.push({ x: g.x, y: g.y, r: 26 }, { x: g.x - 20, y: g.y + 20, r: 12 });
    if (g.state !== 'UNAWARE') list.push({ x: g.x, y: g.y - 34, r: 16 });
  }
  return list;
}

function boxHits(x0, y0, x1, y1, circles) {
  return circles.some((c) => {
    const cx = Math.max(x0, Math.min(c.x, x1));
    const cy = Math.max(y0, Math.min(c.y, y1));
    return Math.hypot(c.x - cx, c.y - cy) < c.r;
  });
}

const SLOT_SHIFTS = [0, 40, -40, 80, -80];

/**
 * Floating words. A guard's word rides above its guard (over the meter), clamped inside the
 * vault, and slides sideways or drops below the guard rather than cover another guard.
 */
export function drawFloaters(ctx, session) {
  const stack = new Map();
  const maxX = session.level.width - FLOAT_MARGIN;
  ctx.font = font(17, 900);
  for (const f of session.floaters) {
    const k = f.t / f.life;
    let x = f.x;
    let y = f.y - k * 18;
    if (f.follow) {
      const g = f.follow;
      const n = stack.get(g) ?? 0;
      stack.set(g, n + 1);
      const half = ctx.measureText(f.text).width / 2 + 4;
      const avoid = blockers(session, g);
      const above = g.y - 62 - k * 14 - n * 20;
      const rows = above >= 18 ? [above, g.y + 46 + n * 20] : [g.y + 46 + n * 20];
      const slots = rows.flatMap((ry) => SLOT_SHIFTS.map((dx) => ({ x: Math.min(maxX, Math.max(FLOAT_MARGIN, g.x + dx)), y: ry })));
      const free = slots.find((c) => !boxHits(c.x - half, c.y - 15, c.x + half, c.y + 5, avoid)) ?? slots[0];
      x = free.x;
      y = free.y;
    }
    ctx.globalAlpha = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0f172a';
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
}
