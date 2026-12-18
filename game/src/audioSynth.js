// Procedural Web Audio: every sound is synthesised here, nothing is loaded. Footsteps are
// filtered noise thumps panned and faded by where the guard is; breakers clunk, lures clink, a
// rising hum marks suspicion, a sting marks the alarm, a chime marks the exit. A low mains hum
// sits under it all. Silent (never throws) when AudioContext is unavailable. M mutes.

let ctx = null;
let master = null;
let noiseBuffer = null;
let muted = false;
let humNodes = null;

export function unlockAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    return;
  }
  const AC = typeof window !== 'undefined' ? window.AudioContext || window.webkitAudioContext : null;
  if (!AC) return;
  try {
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.7;
    master.connect(ctx.destination);
    noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    let seed = 1234567;
    for (let i = 0; i < data.length; i++) {
      seed = (seed * 1103515245 + 12345) & 0x7fffffff;
      data[i] = (seed / 0x7fffffff) * 2 - 1;
    }
    startMainsHum();
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.setTargetAtTime(muted ? 0 : 0.7, ctx.currentTime, 0.02);
  return muted;
}

export const isMuted = () => muted;

function out(pan = 0) {
  if (!ctx.createStereoPanner) return master;
  const p = ctx.createStereoPanner();
  p.pan.value = Math.max(-1, Math.min(1, pan));
  p.connect(master);
  return p;
}

function envGain(dest, peak, attack, decay, t0) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
  g.connect(dest);
  return g;
}

function noiseBurst(dest, freq, q, peak, decay, t0, type = 'bandpass') {
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const f = ctx.createBiquadFilter();
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  src.connect(f);
  f.connect(envGain(dest, peak, 0.004, decay, t0));
  src.start(t0, Math.random() * 0.5, decay + 0.05);
}

function tone(dest, type, f0, f1, peak, attack, decay, t0) {
  const o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(f0, t0);
  if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + attack + decay);
  o.connect(envGain(dest, peak, attack, decay, t0));
  o.start(t0);
  o.stop(t0 + attack + decay + 0.05);
}

function startMainsHum() {
  const g = ctx.createGain();
  g.gain.value = 0.018;
  g.connect(master);
  const a = ctx.createOscillator();
  a.type = 'sawtooth';
  a.frequency.value = 50;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 220;
  a.connect(lp);
  lp.connect(g);
  a.start();
  humNodes = { a, g };
}

/** Guard footstep: volume and pan from its position relative to the listener (the player). */
export function playGuardStep(vol, pan, heavy) {
  if (!ctx || vol < 0.02) return;
  const t = ctx.currentTime;
  const d = out(pan);
  noiseBurst(d, heavy ? 180 : 260, 1.4, 0.5 * vol, 0.09, t);
  tone(d, 'sine', heavy ? 90 : 120, 55, 0.35 * vol, 0.003, 0.08, t);
}

export function playPlayerStep() {
  if (!ctx) return;
  noiseBurst(out(0), 420, 1.2, 0.12, 0.06, ctx.currentTime);
}

export function playBreaker(off) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const d = out(0);
  noiseBurst(d, 900, 0.8, 0.6, 0.12, t);
  tone(d, 'square', off ? 140 : 220, off ? 60 : 300, 0.25, 0.004, 0.18, t);
  tone(d, 'sine', off ? 1800 : 900, off ? 400 : 2400, 0.08, 0.01, 0.35, t + 0.03);
}

export function playThrow() {
  if (!ctx) return;
  noiseBurst(out(0), 1500, 0.6, 0.08, 0.15, ctx.currentTime, 'highpass');
}

/** Brass lure clink: two inharmonic bells. */
export function playClink(pan) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const d = out(pan);
  tone(d, 'triangle', 2350, 2300, 0.25, 0.002, 0.5, t);
  tone(d, 'sine', 3710, 3650, 0.14, 0.002, 0.35, t);
  tone(d, 'triangle', 2350, 2300, 0.12, 0.002, 0.4, t + 0.11);
}

export function playSuspicious() {
  if (!ctx) return;
  tone(out(0), 'sine', 330, 520, 0.12, 0.05, 0.4, ctx.currentTime);
}

export function playSearching() {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(out(0), 'square', 440, 440, 0.07, 0.01, 0.12, t);
  tone(out(0), 'square', 660, 660, 0.07, 0.01, 0.16, t + 0.13);
}

export function playNearMiss() {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(out(0), 'sine', 700, 350, 0.12, 0.01, 0.45, t);
}

export function playRecovered() {
  if (!ctx) return;
  const t = ctx.currentTime;
  tone(out(0), 'sine', 520, 520, 0.08, 0.02, 0.2, t);
  tone(out(0), 'sine', 390, 390, 0.08, 0.02, 0.3, t + 0.18);
}

export function playAlarm() {
  if (!ctx) return;
  const t = ctx.currentTime;
  for (let i = 0; i < 4; i++) tone(out(0), 'sawtooth', 880, 620, 0.13, 0.005, 0.16, t + i * 0.18);
}

export function playExitChime() {
  if (!ctx) return;
  const t = ctx.currentTime;
  [523, 659, 784, 1047].forEach((f, i) => tone(out(0), 'triangle', f, f, 0.14, 0.01, 0.6, t + i * 0.09));
}

/** Play the session's queued cues relative to the player, then clear them. */
export function playCues(session) {
  const p = session.player;
  for (const cue of session.cues) {
    switch (cue.kind) {
      case 'guardStep': {
        const d = Math.hypot(cue.x - p.x, cue.y - p.y);
        playGuardStep(Math.max(0, 1 - d / 420), (cue.x - p.x) / 300, cue.type === 'patrolman');
        break;
      }
      case 'playerStep': playPlayerStep(); break;
      case 'breakerOff': playBreaker(true); break;
      case 'breakerOn': playBreaker(false); break;
      case 'throw': playThrow(); break;
      case 'clink': playClink((cue.x - p.x) / 300); break;
      case 'suspicious': playSuspicious(); break;
      case 'searching': case 'investigate': playSearching(); break;
      case 'nearMiss': playNearMiss(); break;
      case 'recovered': playRecovered(); break;
      case 'alarm': playAlarm(); break;
      case 'exit': playExitChime(); break;
      default:
    }
  }
  session.cues.length = 0;
}

/** Hum swells a little with the worst guard state, a tension bed. */
export function setTension(level) {
  if (!humNodes || !ctx) return;
  humNodes.g.gain.setTargetAtTime(0.018 + level * 0.02, ctx.currentTime, 0.3);
  humNodes.a.frequency.setTargetAtTime(50 + level * 4, ctx.currentTime, 0.3);
}
