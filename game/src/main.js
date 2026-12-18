// Boot and the one loop. Input is read each frame, the vault advances in fixed 1/60 s steps,
// then the frame is painted. Screens: title card, play (with Recon pause, Debrief and Caught
// cards) and the Level Atlas. ?shot=1..4 hands the frame to shotDirector.js instead.
import { createInput } from './inputHandler.js';
import { createSession, ghostRank, stepSession, worstGuardState } from './gameSession.js';
import { LEVEL_COUNT } from './levelCatalog.js';
import { drawScene } from './sceneRenderer.js';
import { drawTopBar, drawBottomBar } from './hudOverlay.js';
import { drawRecon } from './reconOverlay.js';
import { createAtlasPreviews, drawAtlas, stepAtlasPreviews } from './atlasRenderer.js';
import { drawCaught, drawDebrief, drawTitleCard } from './debriefScreen.js';
import { loadProgress, recordClear } from './progressStore.js';
import { breakerInReach } from './breakerSwitches.js';
import { lureLandingPoint } from './lureGadget.js';
import { hitButton, playView, screenToWorld } from './viewLayout.js';
import { isMuted, playCues, setTension, toggleMute, unlockAudio } from './audioSynth.js';
import { stageShot } from './shotDirector.js';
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
};

function announce(text) {
  if (statusLine) statusLine.textContent = text;
}

function startVault(index) {
  app.session = createSession(index);
  app.mode = 'play';
  app.recon = false;
  app.record = null;
  app.caughtAnnounced = false;
  announce(`Vault ${index + 1}: ${app.session.level.name}. ${app.session.level.tip}`);
}

function openAtlas() {
  app.mode = 'atlas';
  app.atlasSelected = app.session.index;
  if (!app.previews) app.previews = createAtlasPreviews(2);
}

function onButton(id) {
  if (id === 'start') app.mode = 'play';
  else if (id === 'atlas') openAtlas();
  else if (id === 'recon') app.recon = !app.recon;
  else if (id === 'retry') startVault(app.session.index);
  else if (id === 'next') {
    if (app.session.index + 1 >= LEVEL_COUNT) openAtlas();
    else startVault(app.session.index + 1);
  } else if (id === 'back') app.mode = 'play';
  else if (id.startsWith('vault-')) startVault(Number(id.slice(6)));
}

function handleInput(input) {
  const { keys, clicks } = input.drain();
  if (keys.length || clicks.length) unlockAudio();
  const frame = { interact: false, throwAt: null };
  for (const code of keys) {
    if (code === 'KeyM') toggleMute();
    if (app.mode === 'title') {
      if (code === 'Enter' || code === 'Space') app.mode = 'play';
      continue;
    }
    if (app.mode === 'atlas') {
      if (code === 'Escape') app.mode = 'play';
      const digit = /^Digit([1-9])$/.exec(code);
      if (digit) startVault(Number(digit[1]) - 1);
      if (code === 'Enter') startVault(app.atlasSelected);
      continue;
    }
    const s = app.session;
    if (code === 'KeyR') startVault(s.index);
    else if (code === 'Escape') openAtlas();
    else if (s.outcome === 'cleared' && (code === 'Enter' || code === 'KeyN')) onButton('next');
    else if (s.outcome === 'caught' && code === 'Enter') startVault(s.index);
    else if (code === 'Tab') app.recon = !app.recon;
    else if (code === 'KeyE' || code === 'Space') frame.interact = true;
    else if ((code === 'KeyQ' || code === 'KeyF') && input.mouse.inside) frame.throwAt = { ...input.mouse };
  }
  for (const c of clicks) {
    const b = hitButton(app.buttons, c.x, c.y);
    if (b) {
      onButton(b.id);
      continue;
    }
    if (app.mode === 'title') app.mode = 'play';
    else if (app.mode === 'play' && !app.session.outcome && !app.recon && c.button === 0) frame.throwAt = { x: c.x, y: c.y };
  }
  return frame;
}

function simulate(input, frame, dt, carry) {
  const s = app.session;
  if (app.mode !== 'play' || app.recon) return carry;
  const view = playView(W, H, s.level);
  const mv = input.moveVector();
  let throwAt = null;
  if (frame.throwAt) throwAt = screenToWorld(view, frame.throwAt.x, frame.throwAt.y);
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
    announce(`Vault cleared. Rank ${ghostRank(s.stats)}.`);
  }
  if (s.outcome === 'caught' && !app.caughtAnnounced) {
    app.caughtAnnounced = true;
    announce('Alarm raised. Press R to retry.');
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
  if (w.x < 0 || w.y < 0 || w.x > s.level.width || w.y > s.level.height) return null;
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
  announce('Switchyard. Press Enter or click to begin.');
  function frame(now) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    app.time += dt;
    const f = handleInput(input);
    carry = simulate(input, f, dt, carry);
    if (app.mode === 'atlas') stepAtlasPreviews(app.previews, dt);
    if (app.mode === 'play') {
      playCues(app.session);
      const worst = worstGuardState(app.session);
      setTension({ UNAWARE: 0, SUSPICIOUS: 0.4, SEARCHING: 0.7, ALARM: 1 }[worst]);
    }
    render(input);
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

function runShot(n) {
  const scene = stageShot(n);
  let painted = 0;
  function paint() {
    resize();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (scene.mode === 'atlas') drawAtlas(ctx, W, H, scene.previews, scene.progress, scene.selected, scene.time, dpr);
    else paintPlay(scene.session, scene);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

const shot = new URLSearchParams(window.location.search).get('shot');
if (shot) runShot(Number(shot));
else runGame();
