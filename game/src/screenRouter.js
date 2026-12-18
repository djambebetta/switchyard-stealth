// Which screen is up and how input moves between them: title card -> play (Recon, Debrief,
// Caught) <-> Level Atlas. Turns queued key presses and clicks into screen changes and into the
// one-shot actions (breaker, lure throw) the next simulation step should take.
import { LEVEL_COUNT } from './levelCatalog.js';
import { createSession } from './gameSession.js';
import { createAtlasPreviews } from './atlasRenderer.js';
import { hitButton } from './viewLayout.js';
import { setTension, toggleMute, unlockAudio } from './audioSynth.js';

export function startVault(app, index) {
  app.session = createSession(index);
  app.mode = 'play';
  app.recon = false;
  app.record = null;
  app.caughtAnnounced = false;
  app.announce(`Vault ${index + 1}: ${app.session.level.name}. ${app.session.level.tip}`);
}

export function openAtlas(app) {
  app.mode = 'atlas';
  app.atlasSelected = app.session.index;
  if (!app.previews) app.previews = createAtlasPreviews(2);
  setTension(0);
}

export function onButton(app, id) {
  if (id === 'start') app.mode = 'play';
  else if (id === 'atlas') openAtlas(app);
  else if (id === 'recon') app.recon = !app.recon;
  else if (id === 'retry') startVault(app, app.session.index);
  else if (id === 'next') {
    if (app.session.index + 1 >= LEVEL_COUNT) openAtlas(app);
    else startVault(app, app.session.index + 1);
  } else if (id === 'back') app.mode = 'play';
  else if (id.startsWith('vault-')) startVault(app, Number(id.slice(6)));
}

/** Arrow keys walk the 3x3 Atlas grid. */
const ATLAS_MOVES = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -3, ArrowDown: 3 };

function atlasKey(app, code) {
  if (code === 'Escape') app.mode = 'play';
  const digit = /^Digit([1-9])$/.exec(code);
  if (digit) startVault(app, Number(digit[1]) - 1);
  if (code === 'Enter' || code === 'Space') startVault(app, app.atlasSelected);
  if (code in ATLAS_MOVES) {
    const next = app.atlasSelected + ATLAS_MOVES[code];
    const sameRow = Math.abs(ATLAS_MOVES[code]) !== 1 || Math.floor(next / 3) === Math.floor(app.atlasSelected / 3);
    if (next >= 0 && next < LEVEL_COUNT && sameRow) app.atlasSelected = next;
  }
}

/**
 * Drain this frame's presses and clicks. Returns {interact, throwAt} for the simulation, where
 * throwAt is a screen point (simulate() maps it to the world and drops it if off the vault).
 */
export function handleInput(app, input) {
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
      atlasKey(app, code);
      continue;
    }
    const s = app.session;
    if (code === 'KeyR') startVault(app, s.index);
    else if (code === 'Escape') openAtlas(app);
    else if (s.outcome === 'cleared' && (code === 'Enter' || code === 'KeyN')) onButton(app, 'next');
    else if (s.outcome === 'caught' && code === 'Enter') startVault(app, s.index);
    else if (code === 'Tab') app.recon = !app.recon;
    else if (code === 'KeyE' || code === 'Space') frame.interact = true;
    else if ((code === 'KeyQ' || code === 'KeyF') && input.mouse.inside) frame.throwAt = { ...input.mouse };
  }
  for (const c of clicks) {
    const b = hitButton(app.buttons, c.x, c.y);
    if (b) {
      onButton(app, b.id);
      continue;
    }
    if (app.mode === 'title') app.mode = 'play';
    else if (app.mode === 'play' && !app.session.outcome && !app.recon && c.button === 0) frame.throwAt = { x: c.x, y: c.y };
  }
  return frame;
}
