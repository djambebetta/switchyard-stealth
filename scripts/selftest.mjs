// SWITCHYARD selftest: imports the game's own simulation modules (no DOM, no dependencies) and
// checks the levels, raycasting, shadows, detection and recovery, lures, footsteps, breakers,
// and that main.ts hands the entry in. Run: node scripts/selftest.mjs
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = (f) => join(root, 'game', 'src', f);
const { LEVEL_BLUEPRINTS, LEVEL_COUNT } = await import(src('levelCatalog.js'));
const { createSession, stepSession, NO_INPUT } = await import(src('gameSession.js'));
const { TILE, hasClearCorridor, hasLineOfSight, pointInPolygon, distance } = await import(src('geometry.js'));
const { routeLegs } = await import(src('patrolRoutes.js'));
const { findTilePath } = await import(src('gridPathfinder.js'));
const { castShadowQuads, isPointLit } = await import(src('shadowPolygons.js'));
const { STATE, startSearch, updateDetection, hearNoise } = await import(src('suspicionRecovery.js'));
const { toggleBreaker } = await import(src('breakerSwitches.js'));
const { insideLevel, throwLure } = await import(src('lureGadget.js'));
const { playView, screenToWorld } = await import(src('viewLayout.js'));
const { stageShot } = await import(src('shotDirector.js'));
const { sensePlayer } = await import(src('guardAi.js'));
const { bodyHitsWall } = await import(src('playerController.js'));

let passed = 0;
let failed = 0;
function check(name, ok, detail = '') {
  if (ok) passed++;
  else failed++;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
}
const STEP = 1 / 60;
const run = (s, seconds, input = NO_INPUT) => {
  for (let t = 0; t < seconds; t += STEP) stepSession(s, input, STEP);
};

// 1. Levels: bounds, spawn clear of walls and cones, exit reachable, routes on open floor.
check('catalogue holds 9 vaults', LEVEL_COUNT === 9, `${LEVEL_COUNT}`);
for (let i = 0; i < LEVEL_COUNT; i++) {
  const s = createSession(i);
  const L = s.level;
  const name = `vault ${i + 1} ${L.name}`;
  const rowsOk = LEVEL_BLUEPRINTS[i].plan.length === 18 && LEVEL_BLUEPRINTS[i].plan.every((r) => r.length === 36);
  const spawnOk = !bodyHitsWall(L, L.spawn.x, L.spawn.y, s.player.r) && L.spawn.x > 0 && L.spawn.x < L.width && L.spawn.y > 0 && L.spawn.y < L.height;
  const inCone = s.guards.some((g) => pointInPolygon(L.spawn.x, L.spawn.y, g.cone));
  const seen = s.guards.some((g) => sensePlayer(g, s));
  const path = findTilePath(L, Math.floor(L.spawn.x / TILE), Math.floor(L.spawn.y / TILE), Math.floor((L.exit.x + 4) / TILE), Math.floor((L.exit.y + 4) / TILE));
  let routesOk = true;
  for (const g of s.guards) for (const [a, b] of routeLegs(g.route, g.order)) if (!hasClearCorridor(a.x, a.y, b.x, b.y, 8, L.segments)) routesOk = false;
  const breakersOk = L.breakers.length === LEVEL_BLUEPRINTS[i].breakers.length && L.breakers.every((b) => b.lamps.length > 0);
  check(`${name}: 36x18 plan, spawn inside bounds and clear of walls`, rowsOk && spawnOk);
  check(`${name}: spawn outside every initial vision cone`, !inCone && !seen);
  check(`${name}: exit reachable by BFS around walls`, !!path, path ? `${path.length} tiles` : 'no path');
  check(`${name}: patrol routes walk open floor, every breaker wired`, routesOk && breakersOk);
}

// 2. Raycast cones never pass through walls (every cone vertex, all vaults, 6 s of patrol).
{
  let rays = 0;
  let leaks = 0;
  for (let i = 0; i < LEVEL_COUNT; i++) {
    const s = createSession(i, { preview: true });
    for (let t = 0; t < 6; t += STEP) {
      stepSession(s, NO_INPUT, STEP);
      if (Math.round(t / STEP) % 20 !== 0) continue;
      for (const g of s.guards) {
        for (let k = 1; k < g.cone.length; k++) {
          const p = g.cone[k];
          rays++;
          const len = distance(g.x, g.y, p.x, p.y);
          const ex = g.x + ((p.x - g.x) * Math.max(0, len - 0.5)) / (len || 1);
          const ey = g.y + ((p.y - g.y) * Math.max(0, len - 0.5)) / (len || 1);
          let leak = !hasLineOfSight(g.x, g.y, ex, ey, s.level.segments);
          for (let f = 0.05; f < 1 && !leak; f += 0.05) {
            const x = g.x + (ex - g.x) * f;
            const y = g.y + (ey - g.y) * f;
            if (s.level.isSolid(Math.floor(x / TILE), Math.floor(y / TILE))) leak = true;
          }
          if (leak) leaks++;
        }
      }
    }
  }
  check('raycast cones: 0 rays penetrate opaque walls across all 9 vaults', leaks === 0, `${rays} rays checked, ${leaks} leaks`);
}

// 3. Shadow polygons: cover casts shadow geometry; a point behind cover is dark, in front is lit.
{
  const s = createSession(4);
  const L = s.level;
  let quads = 0;
  for (const lamp of L.lamps) quads += castShadowQuads(lamp, L.segments).length;
  check('shadow polygons: cover casts non-empty shadow quads', quads > 0, `${quads} quads`);
  const polysOk = L.lampPolygons.every((p) => p.length > 20);
  check('shadow polygons: every lamp has a raycast light polygon', polysOk);
  // Open floor inside a lamp's reach that the lamp cannot see (cover in between) must be dark.
  let behind = 0;
  let wrong = 0;
  for (const lamp of L.lamps) {
    const poly = L.lampPolygons[lamp.id];
    for (let ty = 0; ty < L.rows; ty++) {
      for (let tx = 0; tx < L.cols; tx++) {
        if (L.isSolid(tx, ty)) continue;
        const x = (tx + 0.5) * TILE;
        const y = (ty + 0.5) * TILE;
        if (distance(lamp.x, lamp.y, x, y) > lamp.r * 0.8 || hasLineOfSight(lamp.x, lamp.y, x, y, L.segments)) continue;
        behind++;
        if (isPointLit(x, y, [lamp], s.lampOn, L.segments) || pointInPolygon(x, y, poly)) wrong++;
      }
    }
  }
  const found = behind > 0 && wrong === 0;
  check('shadow polygons: floor behind cover inside a lamp radius stays in shadow', found, `${behind} shadowed tiles, ${wrong} wrongly lit`);
}

// 4. Detection & recovery: UNAWARE -> SUSPICIOUS -> SEARCHING -> UNAWARE, and -> ALARM.
{
  const g = { state: STATE.UNAWARE, suspicion: 0, peak: 0, alarm: 0, searchT: 0, searchDur: 1 };
  const seen = { strength: 1, x: 100, y: 100 };
  const trail = [g.state];
  const note = () => trail[trail.length - 1] !== g.state && trail.push(g.state);
  updateDetection(g, seen, STEP); note();
  let events = [];
  for (let t = 0; t < 3 && g.state !== STATE.SEARCHING; t += STEP) events.push(updateDetection(g, seen, STEP)), note();
  g.arrived = true;
  for (let t = 0; t < 10 && g.state === STATE.SEARCHING; t += STEP) events.push(updateDetection(g, null, STEP)), note();
  check('detection: UNAWARE -> SUSPICIOUS -> SEARCHING -> UNAWARE (recovery)', trail.join('>') === 'UNAWARE>SUSPICIOUS>SEARCHING>UNAWARE' && events.includes('recovered'), trail.join(' > '));
  // Near miss: seen briefly, then hidden.
  const n = { state: STATE.UNAWARE, suspicion: 0, peak: 0, alarm: 0 };
  for (let t = 0; t < 0.6; t += STEP) updateDetection(n, seen, STEP);
  let nearMiss = false;
  for (let t = 0; t < 5; t += STEP) if (updateDetection(n, null, STEP) === 'nearMiss') nearMiss = true;
  check('detection: a partial ? meter that drains back registers a NEAR MISS', nearMiss && n.state === STATE.UNAWARE);
  // Alarm: seen, searching, then seen again.
  const a = { state: STATE.UNAWARE, suspicion: 0, peak: 0, alarm: 0 };
  const states = new Set();
  for (let t = 0; t < 6 && a.state !== STATE.ALARM; t += STEP) updateDetection(a, seen, STEP), states.add(a.state);
  check('detection: staying in sight escalates SUSPICIOUS -> SEARCHING -> ALARM', a.state === STATE.ALARM && states.has(STATE.SEARCHING));
  // In the real engine: a lit player in front of a guard gets caught; recovery in a live session.
  const s = createSession(0);
  const g0 = s.guards[0];
  Object.assign(s.player, { x: g0.x + Math.cos(g0.facing) * 120, y: g0.y + Math.sin(g0.facing) * 120 });
  for (const l of s.level.lamps) s.lampOn[l.id] = true;
  const saw = new Set();
  for (let t = 0; t < 8 && !s.outcome; t += STEP) stepSession(s, NO_INPUT, STEP), saw.add(g0.state);
  check('engine: a player standing in a guard cone is caught (ALARM)', s.outcome === 'caught' && saw.has(STATE.SUSPICIOUS) && saw.has(STATE.SEARCHING));
  const r = createSession(0);
  const gr = r.guards[0];
  Object.assign(r.player, { x: gr.x + Math.cos(gr.facing) * 150, y: gr.y + Math.sin(gr.facing) * 150 });
  let t = 0;
  for (; t < 4 && gr.state !== STATE.SEARCHING; t += STEP) stepSession(r, NO_INPUT, STEP);
  Object.assign(r.player, r.level.spawn); // break line of sight: back behind the gallery wall
  let recovered = false;
  for (let u = 0; u < 20 && !r.outcome; u += STEP) {
    stepSession(r, NO_INPUT, STEP);
    if (gr.state === STATE.UNAWARE) recovered = true;
    if (recovered && !gr.returning) break;
  }
  check('engine: seen, then hidden: the search times out and the guard returns to patrol', recovered && !r.outcome && r.stats.recoveries >= 1);
}

// 5. Lure: the clink is a sound event and pulls a guard off its route toward the lure.
{
  const s = createSession(0);
  const g = s.guards[0];
  run(s, 0.5);
  Object.assign(g, { x: 13.5 * TILE, y: 9.5 * TILE });
  const routeY = g.y;
  Object.assign(s.player, { x: 3.5 * TILE, y: 13.5 * TILE });
  const target = { x: 12.5 * TILE, y: 13.5 * TILE };
  const thrown = throwLure(s, target.x, target.y);
  let heard = false;
  let sawSound = false;
  for (let t = 0; t < 1 && !heard; t += STEP) {
    stepSession(s, NO_INPUT, STEP);
    if (s.rings.some((r) => r.kind === 'lure')) sawSound = true;
    if (g.state === STATE.SEARCHING && g.marker?.kind === 'NOISE') heard = true;
  }
  const land = s.lures[0];
  const d0 = distance(g.x, g.y, land.x, land.y);
  run(s, 2);
  const d1 = distance(g.x, g.y, land.x, land.y);
  check('lure: thrown lure lands and emits a sound event (rings)', thrown && land.landed && sawSound && s.luresLeft === s.level.lures - 1);
  check('lure: the clink pulls the guard off its patrol line toward the lure', heard && d1 < d0 - 40 && g.y > routeY + 40, `distance ${d0.toFixed(0)} -> ${d1.toFixed(0)}`);
}

// 6. Guard footsteps: every moving guard leaves footstep rings.
{
  let all = true;
  for (let i = 0; i < LEVEL_COUNT; i++) {
    const s = createSession(i, { preview: true });
    const counts = new Map();
    for (let t = 0; t < 4; t += STEP) {
      stepSession(s, NO_INPUT, STEP);
      for (const c of s.cues) if (c.kind === 'guardStep') counts.set(c.type, (counts.get(c.type) ?? 0) + 1);
      s.cues.length = 0;
    }
    const movers = s.guards.filter((g) => g.route.length > 1);
    const ringCount = s.rings.filter((r) => r.kind === 'guard').length;
    if (movers.length && ringCount === 0) all = false;
  }
  check('footsteps: moving guards emit footstep rings in every vault', all);
  const s = createSession(0);
  const mv = { ...NO_INPUT, moveX: 1 };
  run(s, 1, mv);
  const walkRings = s.rings.filter((r) => r.kind === 'player').length;
  const s2 = createSession(0);
  run(s2, 1, { ...mv, sneak: true });
  const sneakRings = s2.rings.filter((r) => r.kind === 'player').length;
  check('footsteps: walking makes noise rings, SHIFT-sneaking is silent', walkRings > 0 && sneakRings === 0, `walk ${walkRings}, sneak ${sneakRings}`);
}

// 7. Breakers: throwing one kills its lamps, darkens the floor, and conceals the player there.
{
  const s = createSession(0);
  const b = s.level.breakers[0];
  const lamp = s.level.lamps[b.lamps[0]];
  const spot = { x: lamp.x, y: lamp.y + 8 };
  const litBefore = isPointLit(spot.x, spot.y, s.level.lamps, s.lampOn, s.level.segments);
  Object.assign(s.player, { x: b.x, y: b.y });
  stepSession(s, { ...NO_INPUT, interact: true }, STEP);
  const litAfter = isPointLit(spot.x, spot.y, s.level.lamps, s.lampOn, s.level.segments);
  check('breaker: E toggles the breaker and kills its linked lamp', s.breakerOpen[b.id] && !s.lampOn[lamp.id] && s.stats.breakersFlipped === 1);
  check('breaker: lit floor under the lamp becomes shadow', litBefore && !litAfter);
  // Concealment: same guard and distance, lit vs dark.
  const probe = (lampOn) => {
    const t = createSession(0);
    t.lampOn[lamp.id] = lampOn;
    Object.assign(t.guards[0], { x: spot.x - 150, y: spot.y, facing: 0 });
    Object.assign(t.player, { x: spot.x, y: spot.y, moving: false });
    t.playerLit = isPointLit(spot.x, spot.y, t.level.lamps, t.lampOn, t.level.segments);
    return sensePlayer(t.guards[0], t);
  };
  check('breaker: a guard 150 px away sees the player under a live lamp but not once it is killed', !!probe(true) && !probe(false));
  const heard = s.guards.some((gg) => gg.state === STATE.SEARCHING) || s.rings.some((r) => r.kind === 'breaker');
  check('breaker: the clunk is a noise (ring) nearby guards can hear', heard);
}

// 8. Shots are genuine simulation states: nothing hand-set, every alert explained by the sim.
{
  const director = readFileSync(src('shotDirector.js'), 'utf8');
  const forged = director.match(/\.(state|suspicion|alarm|searchT|peak)\s*=|stats\.\w+\s*(=|\+=)/);
  check('shots: shotDirector.js never writes guard state, suspicion, alarm, search timers or stats', !forged, forged ? `found "${forged[0]}"` : '');
  const reasons = new Set(['suspicious', 'spotted', 'heard', 'investigate']);
  for (const n of [1, 2, 3]) {
    const s = stageShot(n).session;
    const unexplained = s.guards.filter((g) => g.state !== STATE.UNAWARE && !sensePlayer(g, s) && !s.log.some((e) => e.guard === g.id && reasons.has(e.event)));
    const alerted = s.guards.filter((g) => g.state !== STATE.UNAWARE).map((g) => `${g.type}:${g.state}`).join(', ');
    check(`shot ${n}: outcome is null (not caught, not cleared)`, s.outcome === null, String(s.outcome));
    check(`shot ${n}: every non-UNAWARE guard is explained by sensePlayer or the event log`, unexplained.length === 0, alerted || 'all calm');
  }
  const s1 = stageShot(1).session;
  const p1 = s1.guards[0];
  check('shot 1: the near-miss "?" is real: SUSPICIOUS, draining, out of sight, player in a killed lamp footprint',
    p1.state === STATE.SUSPICIOUS && p1.suspicion > 0.3 && !sensePlayer(p1, s1) && !s1.playerLit
      && s1.level.lamps.some((l, i) => !s1.lampOn[i] && pointInPolygon(s1.player.x, s1.player.y, s1.level.lampPolygons[i])),
    `suspicion ${p1.suspicion.toFixed(2)}`);
  const s2 = stageShot(2).session;
  const p2 = s2.guards[0];
  check('shot 2: LAST SEEN search comes from a real sighting (alert counted, player now unseen)',
    p2.state === STATE.SEARCHING && p2.marker?.kind === 'LAST SEEN' && s2.stats.alerts === 1 && s2.log.some((e) => e.guard === p2.id && e.event === 'spotted') && !sensePlayer(p2, s2));
  const s3 = stageShot(3).session;
  const lured = s3.guards.filter((g) => g.marker?.kind === 'NOISE');
  const apart = lured.length >= 2 ? distance(lured[0].x, lured[0].y, lured[1].x, lured[1].y) / TILE : 0;
  check('shot 3: the lure pulls two guards, at least 3 tiles apart on screen', lured.length >= 2 && apart >= 3, `${lured.length} lured, ${apart.toFixed(1)} tiles apart`);
}

// 9. A guard investigating a noise that glimpses the player SPOTS them (alert + grace), never
//    jumps straight to ALARM; breaking line of sight still recovers.
{
  const seen = { strength: 1.5, x: 200, y: 200 };
  for (const kind of ['NOISE', 'HEARD']) {
    const g = { state: STATE.UNAWARE, suspicion: 0, peak: 0, alarm: 0, searchT: 0, searchDur: 1 };
    startSearch(g, 100, 100, kind);
    const events = [];
    for (let t = 0; t < 4 && g.state !== STATE.ALARM; t += STEP) {
      const e = updateDetection(g, seen, STEP);
      if (e) events.push(e);
    }
    check(`detection: a ${kind} search that sees the player emits spotted before alarm`, events[0] === 'spotted' && events.indexOf('alarm') > 0, events.join(' > '));
    const r = { state: STATE.UNAWARE, suspicion: 0, peak: 0, alarm: 0, searchT: 0, searchDur: 1 };
    startSearch(r, 100, 100, kind);
    const first = updateDetection(r, seen, STEP);
    const fresh = r.marker.kind === 'LAST SEEN' && r.alarm === 0 && r.searchT === r.searchDur;
    r.arrived = true;
    let back = null;
    for (let t = 0; t < 10 && r.state !== STATE.UNAWARE; t += STEP) back = updateDetection(r, null, STEP) ?? back;
    check(`detection: ${kind} search -> spotted -> line of sight broken -> recovers to UNAWARE`, first === 'spotted' && fresh && r.state === STATE.UNAWARE && back === 'recovered');
  }
  // In the engine: play on from the lure shot; any alarm must be preceded by that guard's spotted.
  const s = stageShot(3).session;
  for (let t = 0; t < 10 && !s.outcome; t += STEP) stepSession(s, { ...NO_INPUT, sneak: true }, STEP);
  const badAlarm = s.log.some((e, i) => e.event === 'alarm' && !s.log.slice(0, i).some((p) => p.guard === e.guard && p.event === 'spotted'));
  check('engine: after a lure, no guard reaches ALARM without first spotting (alert counted)', !badAlarm && (s.outcome !== 'caught' || s.stats.alerts >= 1), `${s.outcome ?? 'still hidden'}, ${s.stats.alerts} alerts`);
}

// 10. Input edges: off-vault clicks keep the lure; footsteps cannot pin a guard; Atlas cues drain.
{
  const s = createSession(0);
  const before = s.luresLeft;
  stepSession(s, { ...NO_INPUT, throwAt: { x: 100, y: -300 } }, STEP);
  check('lure: a throw at y = -300 (a HUD click) does not consume a lure', s.luresLeft === before && s.lures.length === 0, `${s.luresLeft}/${before}`);
  const view = playView(1280, 720, s.level);
  const topBar = screenToWorld(view, 640, 20);
  const bottomBar = screenToWorld(view, 640, 700);
  const floor = screenToWorld(view, 640, 360);
  check('lure: clicks on the top / bottom HUD bars map outside the vault; the floor maps inside',
    !insideLevel(s.level, topBar.x, topBar.y) && !insideLevel(s.level, bottomBar.x, bottomBar.y) && insideLevel(s.level, floor.x, floor.y));
  const g = { state: STATE.UNAWARE, suspicion: 0, peak: 0, alarm: 0, noiseCd: 0 };
  hearNoise(g, 10, 10, 'step', false);
  const once = g.suspicion;
  hearNoise(g, 10, 10, 'step', false);
  check('footsteps: a Patrolman/Sweeper gains footstep suspicion at most once per second', once > 0 && g.suspicion === once && g.noiseCd > 0);
  const p = createSession(3, { preview: true });
  run(p, 3);
  check('atlas: preview sessions drain their audio cue queue', p.cues.length === 0 && p.sounds.length === 0);
}

// 11. main.ts hands the entry in.
{
  const out = '/tmp/mf-selftest';
  rmSync(out, { recursive: true, force: true });
  let ok = true;
  let detail = '';
  try {
    execFileSync('node', ['main.ts'], { cwd: root, env: { ...process.env, MAKEFUN_OUTPUT_DIR: out }, stdio: 'pipe' });
    const dossier = JSON.parse(readFileSync(join(out, 'dossier.json'), 'utf8'));
    ok = !!dossier && existsSync(join(out, 'game', 'index.html'));
    detail = `${Object.keys(dossier).length} top-level keys`;
  } catch (e) {
    ok = false;
    detail = String(e.stderr ?? e.message).slice(0, 300);
  }
  rmSync(out, { recursive: true, force: true });
  check('main.ts: MAKEFUN_OUTPUT_DIR run exits 0 and writes a valid dossier.json', ok, detail);
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
