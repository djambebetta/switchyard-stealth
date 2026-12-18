// End-of-vault screens over the frozen level: the Debrief when you reach the exit (time, alerts,
// near misses, lures, breakers, recoveries and a Ghost Rank) and the Caught card when a guard
// raises the alarm, plus the title card shown on first load.
import { COLORS, font } from './palette.js';
import { ghostRank } from './gameSession.js';
import { LEVEL_COUNT } from './levelCatalog.js';
import { button, fitFont, formatTime, panel } from './uiPrimitives.js';

const RANK_COLOR = { GHOST: COLORS.ghost, SHADOW: '#c4b5fd', AGENT: '#fdba74' };
const RANK_LINE = {
  GHOST: 'Never searched for. Nobody knows you were here.',
  SHADOW: 'One guard went looking — and gave up.',
  AGENT: 'They knew someone was inside. You got out anyway.',
};

export function drawDebrief(ctx, W, H, session, record) {
  const buttons = [];
  ctx.fillStyle = 'rgba(5, 8, 18, 0.55)';
  ctx.fillRect(0, 0, W, H);
  const w = 520;
  const h = 420;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(12, 17, 30, 0.97)', COLORS.exit, 14);
  const rank = ghostRank(session.stats);
  ctx.textAlign = 'center';
  ctx.font = font(15, 800);
  ctx.fillStyle = '#6ee7b7';
  ctx.fillText(`VAULT ${session.index + 1} · ${session.level.name} · EXTRACTED`, x + w / 2, y + 38);
  ctx.font = font(58, 900);
  ctx.fillStyle = RANK_COLOR[rank];
  ctx.fillText(rank === 'GHOST' ? `★ ${rank}` : rank, x + w / 2, y + 104);
  ctx.font = font(15, 600);
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(RANK_LINE[rank], x + w / 2, y + 132);
  const rows = [
    ['TIME', formatTime(session.time) + (record?.bestTime != null ? `   (best ${formatTime(record.bestTime)})` : '')],
    ['ALERTS', String(session.stats.alerts)],
    ['NEAR MISSES', String(session.stats.nearMisses)],
    ['SEARCHES SHAKEN OFF', String(session.stats.recoveries)],
    ['LURES THROWN', `${session.stats.luresUsed} / ${session.level.lures}`],
    ['BREAKERS THROWN', String(session.stats.breakersFlipped)],
  ];
  rows.forEach(([k, v], i) => {
    const ry = y + 172 + i * 30;
    ctx.textAlign = 'left';
    ctx.font = font(15, 800);
    ctx.fillStyle = COLORS.textDim;
    ctx.fillText(k, x + 60, ry);
    ctx.textAlign = 'right';
    ctx.font = font(20, 900);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(v, x + w - 60, ry);
  });
  const by = y + h - 64;
  const last = session.index + 1 >= LEVEL_COUNT;
  button(ctx, buttons, 'next', last ? 'ATLAS ↵' : 'NEXT VAULT ↵', x + 30, by, 190, 44, true);
  button(ctx, buttons, 'retry', 'RETRY (R)', x + 232, by, 120, 44);
  button(ctx, buttons, 'atlas', 'ATLAS (ESC)', x + 364, by, 126, 44);
  return buttons;
}

export function drawCaught(ctx, W, H, session) {
  const buttons = [];
  const k = Math.min(1, session.outcomeT / 0.6);
  ctx.fillStyle = `rgba(80, 6, 14, ${0.45 * k})`;
  ctx.fillRect(0, 0, W, H);
  if (session.outcomeT < 0.5) return buttons;
  const w = 460;
  const h = 210;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(24, 8, 12, 0.96)', '#ef4444', 14);
  ctx.textAlign = 'center';
  ctx.font = font(48, 900);
  ctx.fillStyle = '#f87171';
  ctx.fillText('ALARM!', x + w / 2, y + 66);
  ctx.font = font(16, 700);
  ctx.fillStyle = COLORS.text;
  const by = session.caughtBy ? `A ${session.caughtBy.type} confirmed you. Break line of sight sooner.` : 'You were seen.';
  fitFont(ctx, by, 16, w - 40, 700);
  ctx.fillText(by, x + w / 2, y + 102);
  button(ctx, buttons, 'retry', 'RETRY (R)', x + 40, y + h - 70, 180, 46, true);
  button(ctx, buttons, 'atlas', 'ATLAS (ESC)', x + 240, y + h - 70, 180, 46);
  return buttons;
}

export function drawTitleCard(ctx, W, H) {
  const buttons = [];
  ctx.fillStyle = 'rgba(5, 8, 18, 0.62)';
  ctx.fillRect(0, 0, W, H);
  const w = 640;
  const h = 430;
  const x = (W - w) / 2;
  const y = (H - h) / 2;
  panel(ctx, x, y, w, h, 'rgba(12, 17, 30, 0.97)', COLORS.brass, 14);
  ctx.textAlign = 'center';
  ctx.font = font(60, 900);
  ctx.fillStyle = COLORS.brass;
  ctx.fillText('SWITCHYARD', x + w / 2, y + 82);
  ctx.font = font(17, 700);
  ctx.fillStyle = COLORS.text;
  ctx.fillText('Slip through nine relay vaults of a sleeping power station.', x + w / 2, y + 118);
  ctx.fillText('Throw the brass breakers, kill the lamps, walk out through the dark.', x + w / 2, y + 142);
  const lines = [
    ['WASD / ARROWS', 'move'],
    ['SHIFT', 'sneak — silent footsteps'],
    ['E / SPACE', 'throw a wall breaker'],
    ['CLICK / Q / F', 'throw a brass lure at the cursor'],
    ['TAB', 'recon: routes and lap times'],
    ['ESC', 'level atlas   ·   R restart   ·   M mute'],
  ];
  lines.forEach(([k, v], i) => {
    const ly = y + 190 + i * 28;
    ctx.textAlign = 'right';
    ctx.font = font(15, 900);
    ctx.fillStyle = COLORS.brass;
    ctx.fillText(k, x + 250, ly);
    ctx.textAlign = 'left';
    ctx.font = font(15, 600);
    ctx.fillStyle = COLORS.text;
    ctx.fillText(v, x + 266, ly);
  });
  button(ctx, buttons, 'start', 'BEGIN · CLICK OR ENTER', x + w / 2 - 150, y + h - 64, 300, 46, true);
  return buttons;
}
