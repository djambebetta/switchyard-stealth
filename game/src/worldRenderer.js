// The static switchyard: sandstone floor tiles, floor conduits from breakers to lamps, dotted
// patrol tracks with waypoint pause ticks, the EXIT pad, bevelled obsidian cover with drop
// shadows, brass wall breakers and the overhead lamp fixtures. All drawn in world units.
import { TILE } from './geometry.js';
import { COLORS, font } from './palette.js';
import { ARCHETYPES, routeLegs } from './patrolRoutes.js';
import { conduitPath } from './breakerSwitches.js';

export function drawFloor(ctx, level) {
  ctx.fillStyle = COLORS.floor;
  ctx.fillRect(0, 0, level.width, level.height);
  ctx.strokeStyle = COLORS.floorSeam;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let x = TILE / 2; x < level.width; x += TILE) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, level.height);
  }
  ctx.stroke();
  ctx.strokeStyle = COLORS.floorGrid;
  ctx.beginPath();
  for (let x = 0; x <= level.width; x += TILE) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x, level.height);
  }
  for (let y = 0; y <= level.height; y += TILE) {
    ctx.moveTo(0, y);
    ctx.lineTo(level.width, y);
  }
  ctx.stroke();
}

/** Floor conduits: live ones glow brass with a travelling pulse; dead ones are dashed indigo. */
export function drawConduits(ctx, session, time) {
  const { level } = session;
  for (const b of level.breakers) {
    const open = session.breakerOpen[b.id];
    for (const id of b.lamps) {
      const pts = conduitPath(b, level.lamps[id]);
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (const p of pts.slice(1)) ctx.lineTo(p.x, p.y);
      if (open) {
        ctx.setLineDash([6, 6]);
        ctx.strokeStyle = COLORS.conduitDead;
        ctx.lineWidth = 4;
        ctx.stroke();
        ctx.setLineDash([]);
      } else {
        ctx.strokeStyle = 'rgba(245, 185, 66, 0.28)';
        ctx.lineWidth = 8;
        ctx.stroke();
        ctx.strokeStyle = COLORS.conduitLive;
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.setLineDash([4, 22]);
        ctx.lineDashOffset = -time * 60;
        ctx.strokeStyle = '#fff7d6';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.lineDashOffset = 0;
      }
    }
  }
}

/** Dotted patrol tracks. `strong` (Recon view) draws them bold with pause labels. */
export function drawPatrolTracks(ctx, session, strong = false, labels = true) {
  for (const g of session.guards) {
    const arch = ARCHETYPES[g.type];
    ctx.strokeStyle = arch.color;
    ctx.globalAlpha = strong ? 0.95 : 0.55;
    ctx.lineWidth = strong ? 3 : 2;
    ctx.setLineDash(strong ? [8, 6] : [3, 7]);
    ctx.beginPath();
    for (const [a, b] of routeLegs(g.route, g.order)) {
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
    for (const wp of g.route) {
      ctx.fillStyle = arch.color;
      ctx.beginPath();
      ctx.arc(wp.x, wp.y, strong ? 5 : 3.5, 0, Math.PI * 2);
      ctx.fill();
      if (labels && wp.pause > 0) {
        ctx.font = font(strong ? 13 : 10);
        ctx.fillStyle = strong ? '#fff' : 'rgba(40, 30, 20, 0.7)';
        ctx.textAlign = 'center';
        ctx.fillText(`${wp.pause}s`, wp.x, wp.y - 8);
      }
    }
    ctx.globalAlpha = 1;
  }
}

export function drawExit(ctx, level, time) {
  const e = level.exit;
  const cx = e.x + e.w / 2;
  const cy = e.y + e.h / 2;
  const pulse = 0.5 + 0.5 * Math.sin(time * 3);
  ctx.fillStyle = COLORS.exitGlow;
  ctx.fillRect(e.x - 8, e.y - 8, e.w + 16, e.h + 16);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.55)';
  ctx.fillRect(e.x, e.y, e.w, e.h);
  ctx.strokeStyle = COLORS.exit;
  ctx.lineWidth = 3;
  ctx.strokeRect(e.x + 1.5, e.y + 1.5, e.w - 3, e.h - 3);
  // Animated chevron ring.
  ctx.strokeStyle = `rgba(209, 250, 229, ${0.5 + 0.5 * pulse})`;
  ctx.lineWidth = 2.5;
  const r = Math.min(e.w, e.h) / 2 + 6 + pulse * 6;
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + time * 0.8;
    const px = cx + Math.cos(a) * r;
    const py = cy + Math.sin(a) * r;
    ctx.beginPath();
    ctx.moveTo(px + Math.cos(a + 2.5) * 7, py + Math.sin(a + 2.5) * 7);
    ctx.lineTo(px, py);
    ctx.lineTo(px + Math.cos(a - 2.5) * 7, py + Math.sin(a - 2.5) * 7);
    ctx.stroke();
  }
  ctx.font = font(15, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#064e3b';
  ctx.strokeText('EXIT', cx, cy);
  ctx.fillStyle = '#ecfdf5';
  ctx.fillText('EXIT', cx, cy);
  ctx.textBaseline = 'alphabetic';
}

export function drawWalls(ctx, level) {
  ctx.fillStyle = COLORS.wallDrop;
  for (const r of level.wallRects) ctx.fillRect(r.x + 4, r.y + 5, r.w, r.h);
  for (const r of level.wallRects) {
    ctx.fillStyle = COLORS.wall;
    ctx.fillRect(r.x, r.y, r.w, r.h);
    if (r.w >= 20 && r.h >= 20) {
      ctx.fillStyle = COLORS.wallTop;
      ctx.fillRect(r.x + 5, r.y + 5, r.w - 10, r.h - 10);
    }
    ctx.strokeStyle = COLORS.wallBevel;
    ctx.lineWidth = 2;
    ctx.strokeRect(r.x + 1, r.y + 1, r.w - 2, r.h - 2);
    if (!r.border) {
      ctx.strokeStyle = COLORS.wallBrass;
      ctx.beginPath();
      ctx.moveTo(r.x + 2, r.y + r.h - 2);
      ctx.lineTo(r.x + 2, r.y + 2);
      ctx.lineTo(r.x + r.w - 2, r.y + 2);
      ctx.stroke();
    }
  }
}

/** Brass breaker boxes mounted on their wall; the lever is up (live) or down (thrown). */
export function drawBreakers(ctx, session, highlight, time) {
  for (const b of session.level.breakers) {
    const open = session.breakerOpen[b.id];
    const off = { up: [0, -9], down: [0, 9], left: [-9, 0], right: [9, 0] }[b.side];
    const x = b.x + off[0];
    const y = b.y + off[1];
    if (highlight === b) {
      ctx.strokeStyle = `rgba(253, 224, 71, ${0.6 + 0.4 * Math.sin(time * 6)})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(x, y, 20, 0, Math.PI * 2);
      ctx.stroke();
    }
    // A thrown breaker swells to a 28x32 box with a big red lever, so "I killed these" reads.
    const hw = open ? 14 : 11;
    const hh = open ? 16 : 13;
    ctx.fillStyle = COLORS.brassDark;
    ctx.fillRect(x - hw, y - hh, hw * 2, hh * 2);
    ctx.fillStyle = COLORS.brass;
    ctx.fillRect(x - hw + 2, y - hh + 2, hw * 2 - 4, hh * 2 - 4);
    ctx.fillStyle = '#2b2112';
    ctx.fillRect(x - 3, y - hh + 5, 6, hh * 2 - 10);
    ctx.fillStyle = open ? '#ef4444' : '#22c55e';
    if (open) ctx.fillRect(x - 10, y + 3, 20, 9);
    else ctx.fillRect(x - 6, y - 8, 12, 6);
    ctx.strokeStyle = '#2b2112';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - hw + 2, y - hh + 2, hw * 2 - 4, hh * 2 - 4);
  }
}

/**
 * Where a killed lamp used to shine: its raycast footprint outlined in dashed indigo over a faint
 * tint, so the player (and a thumbnail) can see exactly which floor the breaker turned to shadow.
 */
export function drawDeadLampFootprints(ctx, session) {
  const { level } = session;
  level.lamps.forEach((lamp, i) => {
    if (session.lampOn[i]) return;
    const poly = level.lampPolygons[i];
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let k = 1; k < poly.length; k++) ctx.lineTo(poly[k].x, poly[k].y);
    ctx.closePath();
    ctx.fillStyle = COLORS.deadLampFill;
    ctx.fill();
    ctx.setLineDash([8, 6]);
    ctx.strokeStyle = COLORS.deadLamp;
    ctx.lineWidth = 2.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.setLineDash([]);
  });
}

export function drawLampFixtures(ctx, session) {
  session.level.lamps.forEach((lamp, i) => {
    const on = session.lampOn[i];
    if (on) {
      ctx.fillStyle = 'rgba(255, 236, 170, 0.9)';
      ctx.strokeStyle = '#8a6a1c';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#fffbe6';
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
      return;
    }
    // Dead fixture: dark disc, bold X and an OFF tag.
    ctx.fillStyle = '#1e2440';
    ctx.strokeStyle = COLORS.deadLamp;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(lamp.x - 5, lamp.y - 5);
    ctx.lineTo(lamp.x + 5, lamp.y + 5);
    ctx.moveTo(lamp.x + 5, lamp.y - 5);
    ctx.lineTo(lamp.x - 5, lamp.y + 5);
    ctx.stroke();
    ctx.lineCap = 'butt';
    ctx.font = font(12, 900);
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#0b1020';
    ctx.strokeText('OFF', lamp.x, lamp.y - 15);
    ctx.fillStyle = '#c7d2fe';
    ctx.fillText('OFF', lamp.x, lamp.y - 15);
  });
}
