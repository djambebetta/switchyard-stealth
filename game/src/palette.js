// Every colour and font the game draws with: warm sandstone floor so dark cover and guards pop,
// deep indigo for safe shadow, amber/orange/crimson cones by alert state, cyan for the player.

export const COLORS = {
  backdrop: '#0d1220',
  floor: '#d8cbb8',
  floorGrid: 'rgba(92, 72, 48, 0.16)',
  floorSeam: 'rgba(92, 72, 48, 0.07)',
  shadow: 'rgba(24, 32, 96, 0.6)',
  lampGlow: 'rgba(255, 214, 140, 0.16)',
  wall: '#1c2230',
  wallTop: '#262e40',
  wallBevel: '#6b7a96',
  wallDrop: 'rgba(8, 10, 18, 0.42)',
  brass: '#d6a440',
  brassDark: '#7a5a1c',
  conduitLive: '#f5b942',
  conduitDead: 'rgba(129, 140, 248, 0.55)',
  player: '#22d3ee',
  playerHidden: '#67e8f9',
  playerOutline: '#062a33',
  guardBody: '#2a2f3d',
  guardOutline: '#0b0d12',
  exit: '#10b981',
  exitGlow: 'rgba(16, 185, 129, 0.28)',
  marker: '#fb923c',
  noise: '#fcd34d',
  text: '#f8fafc',
  textDim: '#94a3b8',
  panel: 'rgba(12, 17, 30, 0.92)',
  panelEdge: '#334155',
  ghost: '#a5f3fc',
};

/** Cone fill and edge by guard state. */
export const CONE_STYLE = {
  UNAWARE: { fill: 'rgba(255, 186, 36, 0.42)', edge: 'rgba(196, 118, 8, 1)' },
  SUSPICIOUS: { fill: 'rgba(255, 128, 32, 0.5)', edge: 'rgba(214, 80, 10, 1)' },
  SEARCHING: { fill: 'rgba(255, 112, 24, 0.52)', edge: 'rgba(214, 70, 10, 1)' },
  ALARM: { fill: 'rgba(235, 52, 68, 0.55)', edge: 'rgba(170, 20, 40, 1)' },
};

export const FONT = 'system-ui, "Segoe UI", "DejaVu Sans", Arial, sans-serif';
export const font = (size, weight = 700) => `${weight} ${size}px ${FONT}`;
