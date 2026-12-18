// Raycast vision cones, filled and outlined by alert state (amber calm, orange suspicious or
// searching, crimson alarm), plus the dashed arc showing how far each guard can see into shadow.
import { CONE_EDGE, CONE_STYLE } from './palette.js';
import { ARCHETYPES } from './patrolRoutes.js';
import { DETECTION } from './suspicionRecovery.js';

/** Atlas miniatures draw cones ~15% more opaque so nine sets of cones are the first read. */
const MINI_BOOST = 1.15;
const boosted = new Map();
function boostAlpha(rgba) {
  if (!boosted.has(rgba)) {
    boosted.set(rgba, rgba.replace(/([\d.]+)\)$/, (_, a) => `${Math.min(1, Number(a) * MINI_BOOST).toFixed(3)})`));
  }
  return boosted.get(rgba);
}

export function drawCones(ctx, session, mini = false) {
  for (const g of session.guards) {
    const poly = g.cone;
    if (poly.length < 3) continue;
    const style = CONE_STYLE[g.state];
    ctx.beginPath();
    ctx.moveTo(poly[0].x, poly[0].y);
    for (let i = 1; i < poly.length; i++) ctx.lineTo(poly[i].x, poly[i].y);
    ctx.closePath();
    ctx.fillStyle = mini ? boostAlpha(style.fill) : style.fill;
    ctx.fill();
    ctx.strokeStyle = style.edge;
    ctx.lineWidth = CONE_EDGE;
    ctx.lineJoin = 'round';
    ctx.stroke();
    if (mini) continue;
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
