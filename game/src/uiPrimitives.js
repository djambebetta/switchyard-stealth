// Small canvas UI helpers shared by the HUD, Atlas, Debrief and title card: rounded panels,
// buttons, fitted text and stat chips.
import { COLORS, font } from './palette.js';

export function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function panel(ctx, x, y, w, h, fill = COLORS.panel, edge = COLORS.panelEdge, r = 10) {
  roundRect(ctx, x, y, w, h, r);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.strokeStyle = edge;
  ctx.lineWidth = 2;
  ctx.stroke();
}

/** Largest font size (<= size) at which text fits maxWidth; sets ctx.font and returns the size. */
export function fitFont(ctx, text, size, maxWidth, weight = 700, min = 10) {
  let s = size;
  ctx.font = font(s, weight);
  while (s > min && ctx.measureText(text).width > maxWidth) {
    s -= 1;
    ctx.font = font(s, weight);
  }
  return s;
}

/** A clickable button; pushes its hit rect into `buttons`. */
export function button(ctx, buttons, id, label, x, y, w, h, primary = false) {
  roundRect(ctx, x, y, w, h, 8);
  ctx.fillStyle = primary ? '#d6a440' : 'rgba(30, 41, 59, 0.95)';
  ctx.fill();
  ctx.strokeStyle = primary ? '#fde68a' : '#475569';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = primary ? '#1c1405' : COLORS.text;
  fitFont(ctx, label, 16, w - 16, 800);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, x + w / 2, y + h / 2 + 1);
  ctx.textBaseline = 'alphabetic';
  buttons.push({ id, x, y, w, h });
}

/** "LABEL  value" stat chip; returns its width. */
export function statChip(ctx, x, y, label, value, color = COLORS.text) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = font(12, 800);
  ctx.fillStyle = COLORS.textDim;
  ctx.fillText(label, x, y);
  const lw = ctx.measureText(label).width;
  ctx.font = font(24, 900);
  ctx.fillStyle = color;
  ctx.fillText(value, x + lw + 8, y + 1);
  const vw = ctx.measureText(value).width;
  ctx.textBaseline = 'alphabetic';
  return lw + 8 + vw;
}

export function formatTime(t) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}
