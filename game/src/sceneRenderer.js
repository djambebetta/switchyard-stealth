// Composes one frame of a vault in world space, back to front: floor, conduits, lamp shadow veil,
// patrol tracks, exit, cones, walls, breakers, lamps, rings, lures, actors, markers, words.
// The same function draws the full game, the shots and the Level Atlas miniatures.
import { COLORS } from './palette.js';
import { drawShadowVeil } from './lightingRenderer.js';
import { drawBreakers, drawConduits, drawExit, drawFloor, drawLampFixtures, drawPatrolTracks, drawWalls } from './worldRenderer.js';
import {
  drawAimPreview, drawAlertMeters, drawCones, drawFloaters, drawGuards, drawLures, drawPlayer, drawRings, drawSearchMarkers,
} from './actorRenderer.js';

/**
 * view: {ox, oy, s} screen = o + world * s (CSS px). dpr: device pixel ratio.
 * opts: {time, mini, veilKey, highlightBreaker, aimLanding}
 */
export function drawScene(ctx, session, view, dpr, opts = {}) {
  const time = opts.time ?? 0;
  const { level } = session;
  ctx.save();
  ctx.translate(view.ox, view.oy);
  ctx.scale(view.s, view.s);
  ctx.save();
  ctx.beginPath();
  ctx.rect(0, 0, level.width, level.height);
  ctx.clip();
  drawFloor(ctx, level);
  drawConduits(ctx, session, time);
  drawShadowVeil(ctx, session, view.s * dpr, opts.veilKey ?? 'main');
  drawPatrolTracks(ctx, session, false, !opts.mini);
  drawExit(ctx, level, time);
  drawCones(ctx, session);
  drawWalls(ctx, level);
  drawBreakers(ctx, session, opts.highlightBreaker ?? null, time);
  drawLampFixtures(ctx, session);
  drawRings(ctx, session);
  drawLures(ctx, session, time);
  if (opts.aimLanding) drawAimPreview(ctx, session, opts.aimLanding);
  drawGuards(ctx, session);
  drawPlayer(ctx, session, time);
  if (!opts.mini) {
    drawSearchMarkers(ctx, session, time);
    drawAlertMeters(ctx, session);
    drawFloaters(ctx, session);
  }
  ctx.restore();
  ctx.strokeStyle = COLORS.wallBevel;
  ctx.lineWidth = 2 / view.s;
  ctx.strokeRect(0, 0, level.width, level.height);
  ctx.restore();
}
