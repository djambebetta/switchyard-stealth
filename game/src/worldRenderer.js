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
        ctx.lineWidth = 3;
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
      ctx.strokeStyle = 'rgba(214, 164, 64, 0.55)';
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
    ctx.fillStyle = COLORS.brassDark;
    ctx.fillRect(x - 11, y - 13, 22, 26);
    ctx.fillStyle = COLORS.brass;
    ctx.fillRect(x - 9, y - 11, 18, 22);
    ctx.fillStyle = '#2b2112';
    ctx.fillRect(x - 3, y - 8, 6, 16);
    ctx.fillStyle = open ? '#ef4444' : '#22c55e';
    ctx.fillRect(x - 6, open ? y + 2 : y - 8, 12, 6);
    ctx.strokeStyle = '#2b2112';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x - 9, y - 11, 18, 22);
  }
}

export function drawLampFixtures(ctx, session) {
  session.level.lamps.forEach((lamp, i) => {
    const on = session.lampOn[i];
    ctx.fillStyle = on ? 'rgba(255, 236, 170, 0.9)' : '#2a3350';
    ctx.strokeStyle = on ? '#8a6a1c' : '#818cf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(lamp.x, lamp.y, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (on) {
      ctx.fillStyle = '#fffbe6';
      ctx.beginPath();
      ctx.arc(lamp.x, lamp.y, 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.moveTo(lamp.x - 4, lamp.y - 4);
      ctx.lineTo(lamp.x + 4, lamp.y + 4);
      ctx.stroke();
    }
  });
}
