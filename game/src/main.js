// Boot and the one loop. Input is read each frame, the vault advances in fixed 1/60 s steps,
// then the frame is painted. Screens: title card, play (with Recon pause, Debrief and Caught
// cards) and the Level Atlas; screenRouter.js routes input between them. ?shot=1..4 hands the
// frame to shotRunner.js instead.
import { createInput } from './inputHandler.js';
import { createSession, ghostRank, stepSession, worstGuardState } from './gameSession.js';
import { drawScene } from './sceneRenderer.js';
import { drawTopBar, drawBottomBar } from './hudOverlay.js';
import { drawRecon } from './reconOverlay.js';
import { drawAtlas, stepAtlasPreviews } from './atlasRenderer.js';
import { drawCaught, drawDebrief, drawTitleCard } from './debriefScreen.js';
import { loadProgress, recordClear } from './progressStore.js';
import { breakerInReach } from './breakerSwitches.js';
import { insideLevel, lureLandingPoint } from './lureGadget.js';
import { playView, screenToWorld } from './viewLayout.js';
import { isMuted, playCues, setTension } from './audioSynth.js';
import { handleInput } from './screenRouter.js';
import { runShot } from './shotRunner.js';
import { COLORS } from './palette.js';

const STEP = 1 / 60;
const canvas = document.getElementById('game');
const statusLine = document.getElementById('status');
const ctx = canvas.getContext('2d');
let W = 0;
let H = 0;
let dpr = 1;

function resize() {
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  W = window.innerWidth;
  H = window.innerHeight;
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
}
window.addEventListener('resize', resize);
resize();

const app = {
  mode: 'title', // title | play | atlas
  session: createSession(0),
  recon: false,
  progress: loadProgress(),
  previews: null,
  atlasSelected: 0,
  record: null,
  buttons: [],
  time: 0,
  announce(text) {
    if (statusLine) statusLine.textContent = text;
  },
};

function simulate(input, frame, dt, carry) {
  const s = app.session;
  if (app.mode !== 'play' || app.recon) return carry;
  const view = playView(W, H, s.level);
  const mv = input.moveVector();
  let throwAt = null;
  if (frame.throwAt) {
    // A click on the HUD bars or the margins lands off the vault: ignore it, keep the lure.
    const w = screenToWorld(view, frame.throwAt.x, frame.throwAt.y);
    if (insideLevel(s.level, w.x, w.y)) throwAt = w;
  }
  let acc = carry + dt;
  let first = true;
  while (acc >= STEP) {
    stepSession(s, {
      moveX: mv.x,
      moveY: mv.y,
      sneak: input.sneaking(),
      interact: first && frame.interact,
      throwAt: first ? throwAt : null,
    }, STEP);
    first = false;
    acc -= STEP;
  }
  if (first && (frame.interact || throwAt)) stepSession(s, { moveX: 0, moveY: 0, sneak: input.sneaking(), interact: frame.interact, throwAt }, 0);
  if (s.outcome === 'cleared' && !app.record) {
    app.record = recordClear(app.progress, s.index, s.level.name, s.stats, s.time, ghostRank(s.stats));
    app.announce(`Vault cleared. Rank ${ghostRank(s.stats)}.`);
  }
  if (s.outcome === 'caught' && !app.caughtAnnounced) {
    app.caughtAnnounced = true;
    app.announce('Alarm raised. Press R to retry.');
    setTension(0);
  }
  return acc;
}

/** Paint the play screen (also used by the shot director). */
export function paintPlay(session, opts = {}) {
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = COLORS.backdrop;
  ctx.fillRect(0, 0, W, H);
  const view = playView(W, H, session.level);
  drawScene(ctx, session, view, dpr, {
    time: opts.time ?? app.time,
    highlightBreaker: session.outcome ? null : breakerInReach(session),
    aimLanding: opts.aimLanding ?? null,
  });
  if (opts.recon) drawRecon(ctx, session, view);
  drawTopBar(ctx, W, session, opts.banner);
  let buttons = drawBottomBar(ctx, W, H, session, { recon: opts.recon, muted: isMuted() });
  if (session.outcome === 'cleared') buttons = drawDebrief(ctx, W, H, session, opts.record ?? null);
  else if (session.outcome === 'caught') buttons = drawCaught(ctx, W, H, session);
  return buttons;
}

function aimLanding(input) {
  const s = app.session;
  if (!input.mouse.inside || s.outcome || app.recon || s.luresLeft <= 0) return null;
  const view = playView(W, H, s.level);
  const w = screenToWorld(view, input.mouse.x, input.mouse.y);
  if (!insideLevel(s.level, w.x, w.y)) return null;
  return lureLandingPoint(s, w.x, w.y);
}

function render(input) {
  if (app.mode === 'atlas') {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    app.buttons = drawAtlas(ctx, W, H, app.previews, app.progress, app.atlasSelected, app.time, dpr);
    return;
  }
  app.buttons = paintPlay(app.session, { recon: app.recon, record: app.record, aimLanding: aimLanding(input) });
  if (app.mode === 'title') app.buttons = drawTitleCard(ctx, W, H);
}

function runGame() {
  const input = createInput(canvas);
  let last = performance.now();
  let carry = 0;
  app.announce('Switchyard. Press Enter or click to begin.');
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    app.time += dt;
    const f = handleInput(app, input);
    carry = simulate(input, f, dt, carry);
    if (app.mode === 'atlas') stepAtlasPreviews(app.previews, dt);
    if (app.mode === 'play') {
      playCues(app.session);
      // The hum follows the worst guard; the Caught card silences it.
      const worst = app.session.outcome === 'caught' ? 'UNAWARE' : worstGuardState(app.session);
      setTension({ UNAWARE: 0, SUSPICIOUS: 0.4, SEARCHING: 0.7, ALARM: 1 }[worst]);
    }
    render(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) {
  runShot(Number(shot), {
    resize,
    frame() {
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return { ctx, W, H, dpr };
    },
    paintPlay,
  });
}
else runGame();
