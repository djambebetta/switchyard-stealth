// ?shot=1..4: paint one storyboard frame from shotDirector.js with the real renderers (play
// screen or Level Atlas), twice so fonts and canvases settle, then flag window.__shotReady for
// the capture script.
import { stageShot } from './shotDirector.js';
import { drawAtlas } from './atlasRenderer.js';

/** screen: {resize(), frame() -> {ctx, W, H, dpr} with the DPR transform set, paintPlay(session, opts)}. */
export function runShot(n, screen) {
  const scene = stageShot(n);
  let painted = 0;
  function paint() {
    screen.resize();
    const { ctx, W, H, dpr } = screen.frame();
    if (scene.mode === 'atlas') drawAtlas(ctx, W, H, scene.previews, scene.progress, scene.selected, scene.time, dpr);
    else screen.paintPlay(scene.session, scene);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}
