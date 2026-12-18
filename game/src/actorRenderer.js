// Everything that moves or reacts: raycast vision cones (coloured by alert state), footstep and
// noise rings, brass lures, guards with archetype badges, the player, suspicion meters, LAST SEEN
// markers with their countdown, the lure aim arc and floating words like NEAR MISS!
import { COLORS, CONE_STYLE, font } from './palette.js';
import { ARCHETYPES } from './patrolRoutes.js';
import { lurePosition } from './lureGadget.js';
import { DETECTION } from './suspicionRecovery.js';

const TAU = Math.PI * 2;

export function drawCones(ctx, session) {
  for (const g of session.guards) {
    const poly = g.cone;
    if (poly.length < 3) continue;
    const style = CONE_STYLE[g.state];
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
    ctx.closePath();
    ctx.fillStyle = style.fill;
    ctx.fill();
    ctx.strokeStyle = style.edge;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    // Dashed arc: how far this guard can see into shadow.
    const arch = ARCHETYPES[g.type];
    ctx.setLineDash([4, 5]);
    ctx.strokeStyle = 'rgba(255, 245, 220, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(g.x, g.y, arch.range * DETECTION.shadowReach, g.facing - arch.fov / 2, g.facing + arch.fov / 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }
}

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

export function drawGuards(ctx, session) {
  for (const g of session.guards) {
    const arch = ARCHETYPES[g.type];
    const f = g.facing;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.scale(1.25, 1.25);
    // Drop shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(2, 4, 13, 10, 0, 0, TAU);
    ctx.fill();
    ctx.rotate(f);
    // Shoulders with archetype caps.
    ctx.fillStyle = COLORS.guardBody;
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 9, 14, 0, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = arch.color;
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.arc(-1, s * 10, 4.5, 0, TAU);
      ctx.fill();
    }
    // Flashlight emitter.
    ctx.fillStyle = '#fde68a';
    ctx.fillRect(8, -3, 6, 6);
    // Head.
    ctx.fillStyle = '#4b5366';
    ctx.strokeStyle = COLORS.guardOutline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(1, 0, 6, 0, TAU);
    ctx.fill();
    ctx.stroke();
    if (g.type === 'listener') {
      ctx.strokeStyle = arch.color;
      ctx.lineWidth = 2;
      for (const s of [-1, 1]) {
        ctx.beginPath();
        ctx.arc(1, s * 6, 3.5, 0, TAU);
        ctx.stroke();
      }
    }
    ctx.restore();
    // Role badge.
    ctx.fillStyle = arch.color;
    ctx.strokeStyle = '#0b0d12';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(g.x - 15, g.y + 15, 8, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff';
    ctx.font = font(11, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(arch.badge, g.x - 15, g.y + 15.5);
    ctx.textBaseline = 'alphabetic';
  }
}

export function drawPlayer(ctx, session, time) {
  const p = session.player;
  const hidden = !session.playerLit;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(1.15, 1.15);
  if (hidden) {
    ctx.strokeStyle = `rgba(103, 232, 249, ${0.35 + 0.2 * Math.sin(time * 4)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, 15, 0, TAU);
    ctx.stroke();
  }
  if (p.sneaking) {
    ctx.setLineDash([2, 4]);
    ctx.strokeStyle = 'rgba(165, 243, 252, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 19, 0, TAU);
    ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.rotate(p.facing);
  ctx.fillStyle = hidden ? '#0e7490' : COLORS.player;
  ctx.strokeStyle = hidden ? COLORS.playerHidden : COLORS.playerOutline;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(13, 0);
  ctx.lineTo(-8, 10);
  ctx.quadraticCurveTo(-12, 0, -8, -10);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = hidden ? '#083344' : '#0b3b46';
  ctx.beginPath();
  ctx.arc(1, 0, 4.5, 0, TAU);
  ctx.fill();
  ctx.restore();
}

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

export function drawFloaters(ctx, session) {
  for (const f of session.floaters) {
    const k = f.t / f.life;
    ctx.globalAlpha = k < 0.75 ? 1 : 1 - (k - 0.75) / 0.25;
    ctx.font = font(17, 900);
    ctx.textAlign = 'center';
    ctx.lineWidth = 5;
    ctx.strokeStyle = '#0f172a';
    const y = f.y - k * 18;
    ctx.strokeText(f.text, f.x, y);
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, y);
  }
  ctx.globalAlpha = 1;
}
