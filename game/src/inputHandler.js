// Keyboard and mouse. Held keys are polled each frame; presses (E, Q, Tab, R, M, Esc, Enter) and
// clicks are queued as edges so a quick tap is never lost between frames.

const GAME_KEYS = new Set(['Tab', 'Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Escape']);

export function createInput(canvas) {
  const held = new Set();
  const pressed = [];
  const clicks = [];
  const mouse = { x: 0, y: 0, inside: false };

  window.addEventListener('keydown', (e) => {
    if (GAME_KEYS.has(e.code)) e.preventDefault();
    if (!e.repeat) pressed.push(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => held.delete(e.code));
  window.addEventListener('blur', () => held.clear());
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = e.clientX - r.left;
    mouse.y = e.clientY - r.top;
    mouse.inside = true;
  });
  canvas.addEventListener('mouseleave', () => (mouse.inside = false));
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    clicks.push({ x: e.clientX - r.left, y: e.clientY - r.top, button: e.button });
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  const down = (...codes) => codes.some((c) => held.has(c));

  return {
    mouse,
    /** Movement vector from WASD / arrows. */
    moveVector() {
      return {
        x: (down('KeyD', 'ArrowRight') ? 1 : 0) - (down('KeyA', 'ArrowLeft') ? 1 : 0),
        y: (down('KeyS', 'ArrowDown') ? 1 : 0) - (down('KeyW', 'ArrowUp') ? 1 : 0),
      };
    },
    sneaking: () => down('ShiftLeft', 'ShiftRight'),
    /** All key presses and clicks since the last call. */
    drain() {
      const keys = pressed.splice(0);
      const clickList = clicks.splice(0);
      return { keys, clicks: clickList };
    },
  };
}
