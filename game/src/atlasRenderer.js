// The Level Atlas (ESC): a 3x3 grid of all nine vaults, each a live miniature drawn by the real
// scene renderer (walls, cover shadows, lamps, guards walking their beats with their cones, the
// exit), with GHOST / CLEAR badges, guard-type counts and a last-run debrief strip.
import { COLORS, font } from './palette.js';
import { LEVEL_COUNT } from './levelCatalog.js';
import { createSession, stepSession, NO_INPUT } from './gameSession.js';
import { drawScene } from './sceneRenderer.js';
import { ARCHETYPES } from './patrolRoutes.js';
import { button, fitFont, formatTime, panel, roundRect } from './uiPrimitives.js';

/** Nine preview sessions whose guards patrol forever and never perceive anyone. */
export function createAtlasPreviews(warmSeconds = 0) {
  const list = [];
  for (let i = 0; i < LEVEL_COUNT; i++) {
    const s = createSession(i, { preview: true });
    for (let t = 0; t < warmSeconds; t += 1 / 30) stepSession(s, NO_INPUT, 1 / 30);
    list.push(s);
  }
  return list;
}

export function stepAtlasPreviews(previews, dt) {
  for (const s of previews) stepSession(s, NO_INPUT, dt);
}

const plural = (n, one, many = `${one}S`) => `${n} ${n === 1 ? one : many}`;

function guardCounts(session) {
  const c = { patrolman: 0, sweeper: 0, listener: 0 };
  for (const g of session.guards) c[g.type] += 1;
  return c;
}

/** Draw the atlas full screen; returns clickable rects (vault-N, back). */
export function drawAtlas(ctx, W, H, previews, progress, selected, time, dpr) {
  const buttons = [];
  ctx.fillStyle = COLORS.backdrop;
  ctx.fillRect(0, 0, W, H);
  // Header.
  ctx.textAlign = 'left';
  ctx.font = font(14, 800);
  ctx.fillStyle = COLORS.brass;
  ctx.fillText('SWITCHYARD · LEVEL ATLAS', 24, 30);
  ctx.font = font(34, 900);
  ctx.fillStyle = COLORS.text;
  fitFont(ctx, '9 VAULTS · 3 GUARD TYPES · GHOST RATINGS', 34, W * 0.62, 900);
  ctx.fillText('9 VAULTS · 3 GUARD TYPES · GHOST RATINGS', 24, 68);
  const vaults = progress.vaults;
  const ghosted = Object.values(vaults).filter((v) => v.ghost).length;
  const cleared = Object.values(vaults).filter((v) => v.cleared).length;
  ctx.textAlign = 'right';
  ctx.font = font(30, 900);
  ctx.fillStyle = COLORS.ghost;
  ctx.fillText(`★ ${ghosted}/9 GHOSTED`, W - 24, 40);
  ctx.font = font(18, 800);
  ctx.fillStyle = '#86efac';
  ctx.fillText(`✓ ${cleared}/9 CLEARED`, W - 24, 68);

  const top = 86;
  const footer = 54;
  const gap = 12;
  const cellW = (W - 48 - gap * 2) / 3;
  const cellH = (H - top - footer - gap * 2 - 6) / 3;
  for (let i = 0; i < LEVEL_COUNT; i++) {
    const s = previews[i];
    const cx = 24 + (i % 3) * (cellW + gap);
    const cy = top + Math.floor(i / 3) * (cellH + gap);
    const rec = vaults[i];
    const isSel = selected === i;
    panel(ctx, cx, cy, cellW, cellH, 'rgba(17, 24, 39, 0.96)', isSel ? COLORS.brass : '#334155', 10);
    buttons.push({ id: `vault-${i}`, x: cx, y: cy, w: cellW, h: cellH });
    // Title strip: a big brass number disc, the vault name, the GHOST / CLEAR badge.
    ctx.fillStyle = COLORS.brass;
    ctx.beginPath();
    ctx.arc(cx + 22, cy + 21, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#1c1405';
    ctx.font = font(20, 900);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(i + 1), cx + 22, cy + 22);
    ctx.textAlign = 'left';
    ctx.fillStyle = COLORS.text;
    fitFont(ctx, s.level.name, 19, cellW - 150, 900);
    ctx.fillText(s.level.name, cx + 46, cy + 22);
    const badge = rec?.ghost ? { t: '★ GHOST', c: COLORS.ghost } : rec?.cleared ? { t: '✓ CLEAR', c: '#86efac' } : { t: 'OPEN', c: COLORS.textDim };
    ctx.font = font(15, 900);
    ctx.textAlign = 'right';
    ctx.fillStyle = badge.c;
    ctx.fillText(badge.t, cx + cellW - 10, cy + 22);
    ctx.textBaseline = 'alphabetic';
    // Live miniature.
    const mapTop = cy + 42;
    const mapH = cellH - 48;
    const side = 78;
    const mapW = cellW - side - 18;
    const scale = Math.min(mapW / s.level.width, mapH / s.level.height);
    const view = { s: scale, ox: cx + 8, oy: mapTop + (mapH - s.level.height * scale) / 2 };
    drawScene(ctx, s, view, dpr, { time, mini: true, veilKey: `atlas-${i}` });
    // Side column: guards by type, then lures and breakers as icon + digit, best time.
    const counts = guardCounts(s);
    let sy = mapTop + 10;
    const sx = cx + cellW - side - 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (const type of ['patrolman', 'sweeper', 'listener']) {
      const arch = ARCHETYPES[type];
      ctx.fillStyle = arch.color;
      ctx.beginPath();
      ctx.arc(sx + 8, sy, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#fff';
      ctx.font = font(10, 900);
      ctx.textAlign = 'center';
      ctx.fillText(arch.badge, sx + 8, sy + 0.5);
      ctx.textAlign = 'left';
      ctx.font = font(15, 900);
      ctx.fillStyle = counts[type] ? COLORS.text : '#475569';
      ctx.fillText(`×${counts[type]}`, sx + 20, sy + 1);
      sy += 21;
    }
    ctx.font = font(14, 900);
    ctx.fillStyle = COLORS.brass;
    ctx.fillText(`◆${s.level.lures}`, sx + 1, sy + 2);
    ctx.fillStyle = '#a5b4fc';
    ctx.fillText(`▮${s.level.breakers.length}`, sx + 38, sy + 2);
    if (rec?.bestTime != null) {
      ctx.font = font(13, 900);
      ctx.fillStyle = '#86efac';
      ctx.fillText(formatTime(rec.bestTime), sx + 1, sy + 22);
    }
    ctx.textBaseline = 'alphabetic';
  }
  // Footer debrief strip.
  const fy = H - footer + 6;
  roundRect(ctx, 24, fy, W - 48, footer - 14, 8);
  ctx.fillStyle = 'rgba(30, 41, 59, 0.9)';
  ctx.fill();
  const last = progress.lastRun;
  const line = last
    ? `LAST RUN · ${last.levelName} · ${last.rank} · ${formatTime(last.time)} · ${plural(last.alerts, 'ALERT')} · ${plural(last.nearMisses, 'NEAR MISS', 'NEAR MISSES')} · ${plural(last.lures, 'LURE')} · ${plural(last.breakers, 'BREAKER')}`
    : 'NO RUNS YET · Ghost a vault (never let a guard search for you) to earn its ★';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = COLORS.text;
  fitFont(ctx, line, 17, W - 400, 800);
  ctx.fillText(line, 40, fy + (footer - 14) / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  button(ctx, buttons, 'back', 'ESC · BACK', W - 24 - 140, fy + 4, 130, footer - 22);
  ctx.font = font(13, 700);
  ctx.fillStyle = COLORS.textDim;
  ctx.textAlign = 'right';
  ctx.fillText('CLICK A VAULT OR 1–9', W - 24 - 152, fy + (footer - 14) / 2 + 5);
  return buttons;
}
