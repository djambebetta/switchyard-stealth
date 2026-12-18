// Paints what is safe. The whole floor is laid under an indigo shadow veil, then each switched-on
// lamp's raycast polygon is cut out of the veil with a soft rim, so lit floor shows warm sandstone
// and every cast shadow behind cover keeps its crisp edge. Killed lamps leave their floor dark.
import { COLORS } from './palette.js';
import { LIT_CORE } from './shadowPolygons.js';

const veils = new Map();

function veilCanvas(key, w, h) {
  let c = veils.get(key);
  if (!c) {
    c = document.createElement('canvas');
    veils.set(key, c);
  }
  if (c.width !== w || c.height !== h) {
    c.width = w;
    c.height = h;
  }
  return c;
}

function tracePolygon(ctx, poly) {
  ctx.beginPath();
  ctx.moveTo(poly[0].x, poly[0].y);
  for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
  ctx.closePath();
}

/** Draw the shadow veil in world space. `pxPerUnit` is device pixels per world unit. */
export function drawShadowVeil(ctx, session, pxPerUnit, key = 'main') {
  const { level } = session;
  const w = Math.max(1, Math.ceil(level.width * pxPerUnit));
  const h = Math.max(1, Math.ceil(level.height * pxPerUnit));
  const veil = veilCanvas(key, w, h);
  const v = veil.getContext('2d');
  v.setTransform(1, 0, 0, 1, 0, 0);
  v.globalCompositeOperation = 'source-over';
  v.clearRect(0, 0, w, h);
  v.setTransform(pxPerUnit, 0, 0, pxPerUnit, 0, 0);
  v.fillStyle = COLORS.shadow;
  v.fillRect(0, 0, level.width, level.height);
  v.globalCompositeOperation = 'destination-out';
  level.lamps.forEach((lamp, i) => {
    if (!session.lampOn[i]) return;
    const g = v.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, lamp.r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(LIT_CORE * 0.86, 'rgba(0,0,0,1)');
    g.addColorStop(LIT_CORE, 'rgba(0,0,0,0.82)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    v.fillStyle = g;
    tracePolygon(v, level.lampPolygons[i]);
    v.fill();
  });
  v.globalCompositeOperation = 'source-over';
  ctx.drawImage(veil, 0, 0, level.width, level.height);

  // A faint warm glow on lit floor.
  level.lamps.forEach((lamp, i) => {
    if (!session.lampOn[i]) return;
    const g = ctx.createRadialGradient(lamp.x, lamp.y, 0, lamp.x, lamp.y, lamp.r);
    g.addColorStop(0, COLORS.lampGlow);
    g.addColorStop(1, 'rgba(255, 214, 140, 0)');
    ctx.fillStyle = g;
    tracePolygon(ctx, level.lampPolygons[i]);
    ctx.fill();
  });
}
