// The play HUD: a top bar (vault number and name, and the rule banner in bold type) and a bottom
// bar of big readable numbers (lures, breakers, alerts, time), a HIDDEN / LIT status chip, the
// worst guard state and the RECON / ATLAS buttons.
import { COLORS, font } from './palette.js';
import { LEVEL_COUNT } from './levelCatalog.js';
import { breakersThrown } from './breakerSwitches.js';
import { worstGuardState } from './gameSession.js';
import { BOTTOM_BAR, TOP_BAR } from './viewLayout.js';
import { button, fitFont, formatTime, roundRect, statChip } from './uiPrimitives.js';

const STATE_CHIP = {
  UNAWARE: { text: 'ALL GUARDS CALM', color: '#86efac' },
  SUSPICIOUS: { text: 'GUARD SUSPICIOUS', color: '#fdba74' },
  SEARCHING: { text: 'GUARD SEARCHING', color: '#fb923c' },
  ALARM: { text: 'ALARM', color: '#f87171' },
};

/** banner: {title?, text, color?}; defaults to the vault's tip. */
export function drawTopBar(ctx, W, session, banner) {
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, 0, W, TOP_BAR);
  ctx.fillStyle = COLORS.brass;
  ctx.fillRect(0, TOP_BAR - 3, W, 3);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.font = font(13, 800);
  ctx.fillStyle = COLORS.brass;
  ctx.fillText('SWITCHYARD', 18, 24);
  ctx.font = font(22, 900);
  ctx.fillStyle = COLORS.text;
  const name = `VAULT ${session.index + 1}/${LEVEL_COUNT} · ${session.level.name}`;
  fitFont(ctx, name, 22, 300, 900);
  ctx.fillText(name, 18, 50);
  const left = 336;
  const maxW = W - left - 18;
  const b = banner ?? { text: session.level.tip };
  let x = left;
  if (b.title) {
    fitFont(ctx, b.title, 30, maxW * 0.45, 900);
    ctx.fillStyle = b.color ?? '#fb923c';
    ctx.fillText(b.title, x, 44);
    x += ctx.measureText(b.title).width + 14;
  }
  ctx.fillStyle = COLORS.text;
  const size = fitFont(ctx, b.text, b.title ? 20 : 19, W - x - 18, 800);
  ctx.fillText(b.text, x, b.title ? 42 : 40 + (19 - size) / 3);
}

export function drawBottomBar(ctx, W, H, session, opts = {}) {
  const buttons = [];
  const y0 = H - BOTTOM_BAR;
  ctx.fillStyle = '#0b1020';
  ctx.fillRect(0, y0, W, BOTTOM_BAR);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, y0, W, 2);
  const cy = y0 + BOTTOM_BAR / 2;
  let x = 18;
  x += statChip(ctx, x, cy, 'LURES', `${session.luresLeft}/${session.level.lures}`, COLORS.brass) + 26;
  x += statChip(ctx, x, cy, 'BREAKERS', `${breakersThrown(session)}/${session.level.breakers.length}`, '#a5b4fc') + 26;
  x += statChip(ctx, x, cy, 'ALERTS', String(session.stats.alerts), session.stats.alerts ? '#fb923c' : '#86efac') + 26;
  x += statChip(ctx, x, cy, 'TIME', formatTime(session.time)) + 26;

  // Hidden / lit chip.
  const hidden = !session.playerLit;
  const chipText = hidden ? 'IN SHADOW' : 'IN LIGHT';
  ctx.font = font(15, 900);
  const cw = ctx.measureText(chipText).width + 24;
  roundRect(ctx, x, cy - 15, cw, 30, 15);
  ctx.fillStyle = hidden ? '#1e2a5a' : '#f5b942';
  ctx.fill();
  ctx.fillStyle = hidden ? '#c7d2fe' : '#1c1405';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(chipText, x + cw / 2, cy + 1);
  x += cw + 14;
  const st = STATE_CHIP[worstGuardState(session)];
  ctx.fillStyle = st.color;
  ctx.textAlign = 'left';
  ctx.fillText(st.text, x, cy + 1);
  const textEnd = x + ctx.measureText(st.text).width + 24;
  ctx.textBaseline = 'alphabetic';

  // Buttons on the right.
  const bw = 112;
  button(ctx, buttons, 'atlas', 'ESC ATLAS', W - 18 - bw, cy - 17, bw, 34);
  button(ctx, buttons, 'recon', opts.recon ? 'TAB RESUME' : 'TAB RECON', W - 18 - bw * 2 - 10, cy - 17, bw, 34, !!opts.recon);
  ctx.font = font(12, 700);
  ctx.fillStyle = COLORS.textDim;
  ctx.textAlign = 'right';
  const hint = `WASD move · SHIFT sneak · E breaker · CLICK/Q lure · R restart · M ${opts.muted ? 'unmute' : 'mute'}`;
  const hintRight = W - 18 - bw * 2 - 24;
  if (hintRight - textEnd > 260) {
    fitFont(ctx, hint, 12, hintRight - textEnd, 700, 9);
    ctx.fillText(hint, hintRight, cy + 5);
  }
  return buttons;
}
