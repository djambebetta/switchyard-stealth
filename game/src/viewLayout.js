// Where the vault sits on screen: a top banner bar, a bottom HUD bar and the level scaled to fit
// between them, plus the screen <-> world conversion the mouse needs.

export const TOP_BAR = 66;
export const BOTTOM_BAR = 60;

/** Fit a level (world units) into the play area of a W x H CSS-pixel canvas. */
export function playView(W, H, level) {
  const availW = W - 20;
  const availH = H - TOP_BAR - BOTTOM_BAR - 8;
  const s = Math.min(availW / level.width, availH / level.height);
  return {
    s,
    ox: Math.round((W - level.width * s) / 2),
    oy: Math.round(TOP_BAR + 4 + (availH - level.height * s) / 2),
  };
}

export function screenToWorld(view, x, y) {
  return { x: (x - view.ox) / view.s, y: (y - view.oy) / view.s };
}

export function hitButton(buttons, x, y) {
  return buttons.find((b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) ?? null;
}
