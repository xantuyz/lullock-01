// Lullock tuning: every number that sets the mood of the Moon Dial.
// One slow puzzle, no score, no timer — so the numbers here are all about
// gentleness: how slowly rings turn, how softly the light falls, how long a
// breath lasts.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The dial sits in the middle of the night sky.
export const CENTRE_X = 640;
export const CENTRE_Y = 360;

// The moon's face, in the middle of the dial.
export const MOON_RADIUS = 64;

// Three concentric rings, each carrying three little stars.
export const RING_RADII = [118, 184, 250];
export const STARS_PER_RING = 3;
export const TOTAL_STARS = 9;

// The moonbeam leaves the moon toward the upper right. A star wakes when
// its angle comes within this distance of the beam.
export const BEAM_ANGLE = -0.88;
export const WAKE_WINDOW = 0.11;

// How fast a ring turns, in radians per second, from the arrow keys.
// Dusk slows the turning a little, so the end of the session feels heavier.
export const KEY_TURN_SPEED = 0.5;
export const DUSK_SLOWDOWN = 0.35;

// Dusk is the session's dimmer: 0 at the first turn, 1 when every star is
// awake. It eases toward its target instead of jumping.
export const DUSK_EASE = 0.25;
export const MAX_DIM_ALPHA = 0.58;

// A breath lasts five seconds in and five seconds out, four breaths in all.
export const BREATH_SECONDS = 5;
export const BREATH_COUNT = 4;

// The pad chord (C major, soft) and the pentatonic chimes, in hertz.
export const PAD_FREQUENCIES = [130.81, 196.0, 246.94, 329.63];
export const CHIME_FREQUENCIES = [523.25, 587.33, 659.25, 783.99, 880.0];

// Palette: the sky cools and deepens as dusk rises. Each entry is
// [red, green, blue] at dusk 0 and at dusk 1; render blends between them.
export const PALETTE = {
  skyTop: { bright: [43, 52, 96], dim: [10, 14, 34] },
  skyBottom: { bright: [94, 84, 138], dim: [20, 26, 58] },
  ring: { bright: [196, 188, 224], dim: [120, 128, 176] },
  moon: { bright: [250, 240, 205], dim: [214, 214, 196] },
  starDim: { bright: [150, 152, 190], dim: [110, 116, 158] },
  starLit: [255, 214, 130],
  beam: [255, 236, 180],
  text: { bright: [238, 234, 248], dim: [196, 200, 224] },
  textSoft: { bright: [196, 192, 220], dim: [150, 156, 196] },
};

/** Blend two rgb triples by t (0 = first, 1 = second) into an rgb() string. */
export function blendRgb(first, second, t) {
  const r = Math.round(first[0] + (second[0] - first[0]) * t);
  const g = Math.round(first[1] + (second[1] - first[1]) * t);
  const b = Math.round(first[2] + (second[2] - first[2]) * t);
  return `rgb(${r},${g},${b})`;
}

/** Smallest absolute distance between two angles, in radians. */
export function angleDistance(a, b) {
  let d = a - b;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return Math.abs(d);
}
