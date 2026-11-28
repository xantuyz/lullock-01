// The puzzle state: three rings of stars around a sleepy moon, the dusk
// that deepens as stars wake, and the breathing cue that closes the night.
// No drawing and no browser here — only the rules, so the same state can
// drive the live game and the staged screenshot scenes.

import {
  BEAM_ANGLE,
  BREATH_COUNT,
  BREATH_SECONDS,
  DUSK_EASE,
  DUSK_SLOWDOWN,
  KEY_TURN_SPEED,
  RING_RADII,
  STARS_PER_RING,
  TOTAL_STARS,
  WAKE_WINDOW,
  angleDistance,
} from './config.js';

export const EVENT_WOKE = 1;
export const EVENT_ALL_AWAKE = 2;

// Where each star starts on its ring, in radians. None begins near the
// beam, so the first wake always takes a gentle turn or two.
const STAR_OFFSETS = [
  [0.6, 2.4, 4.2],
  [1.2, 3.0, 5.0],
  [0.2, 2.0, 3.8],
];

export function createWorld() {
  const rings = RING_RADII.map((radius, ringIndex) => ({
    radius,
    angle: 0,
    stars: STAR_OFFSETS[ringIndex].map((offset) => ({ offset, awake: false, glow: 0 })),
  }));
  const state = {
    rings,
    selectedRing: 0,
    dusk: 0,
    awakeCount: 0,
    time: 0,
    // Breathing: which breath (0..3), whether breathing in, seconds into it.
    breathIndex: 0,
    breathingIn: true,
    breathTime: 0,
    settled: false,
  };

  function reset() {
    for (const ring of rings) {
      ring.angle = 0;
      for (const star of ring.stars) {
        star.awake = false;
        star.glow = 0;
      }
    }
    state.selectedRing = 0;
    state.dusk = 0;
    state.awakeCount = 0;
    state.time = 0;
    state.breathIndex = 0;
    state.breathingIn = true;
    state.breathTime = 0;
    state.settled = false;
  }

  /** The moon's eye openness: 1 wide awake, 0 closed, easing shut as stars wake. */
  function eyeOpenness() {
    return Math.max(0, 1 - state.awakeCount / TOTAL_STARS);
  }

  /** How full the moon looks: 0 a thin crescent, 1 a round full moon. */
  function moonFullness() {
    return state.awakeCount / TOTAL_STARS;
  }

  /** Turn speed for the keys right now: slower as the night deepens. */
  function turnSpeed() {
    return KEY_TURN_SPEED * (1 - DUSK_SLOWDOWN * state.dusk);
  }

  function turnRing(ringIndex, delta) {
    if (state.settled) return;
    rings[ringIndex].angle += delta;
    // Keep angles bounded so a long session never grows a huge float.
    const twoPi = Math.PI * 2;
    rings[ringIndex].angle = ((rings[ringIndex].angle + Math.PI) % twoPi + twoPi) % twoPi - Math.PI;
  }

  function selectRing(step) {
    state.selectedRing = (state.selectedRing + step + rings.length) % rings.length;
  }

  /** Wake any star that has drifted into the moonbeam. Returns what happened. */
  function checkWake() {
    let events = 0;
    for (const ring of rings) {
      for (const star of ring.stars) {
        if (star.awake) continue;
        if (angleDistance(ring.angle + star.offset, BEAM_ANGLE) < WAKE_WINDOW) {
          star.awake = true;
          state.awakeCount += 1;
          events |= EVENT_WOKE;
        }
      }
    }
    if (state.awakeCount >= TOTAL_STARS && !state.settled) {
      state.settled = true;
      events |= EVENT_ALL_AWAKE;
    }
    return events;
  }

  /**
   * One step of the world. `turn` is -1, 0 or 1 from the held arrow keys
   * for the selected ring; `breathing` is true while the closing cue runs.
   * Returns EVENT_* flags for the caller (sound, screen changes).
   */
  function step(dt, turn, breathing) {
    state.time += dt;
    if (turn !== 0 && !state.settled) {
      turnRing(state.selectedRing, turn * turnSpeed() * dt);
    }
    let events = checkWake();
    // Dusk eases toward the share of stars awake — never a sudden jump.
    const target = state.awakeCount / TOTAL_STARS;
    state.dusk += (target - state.dusk) * Math.min(1, DUSK_EASE * dt * 10);
    if (Math.abs(target - state.dusk) < 0.001) state.dusk = target;
    // A lit star's glow eases in over a second, like a lamp warming up.
    for (const ring of rings) {
      for (const star of ring.stars) {
        const goal = star.awake ? 1 : 0;
        star.glow += (goal - star.glow) * Math.min(1, dt * 1.5);
      }
    }
    if (breathing) {
      state.breathTime += dt;
      if (state.breathTime >= BREATH_SECONDS) {
        state.breathTime = 0;
        if (!state.breathingIn) state.breathIndex += 1;
        state.breathingIn = !state.breathingIn;
      }
    }
    return events;
  }

  /** True once the four slow breaths are done and the night can close. */
  function breathingDone() {
    return state.breathIndex >= BREATH_COUNT;
  }

  reset();
  return {
    state,
    reset,
    step,
    turnRing,
    selectRing,
    checkWake,
    eyeOpenness,
    moonFullness,
    turnSpeed,
    breathingDone,
  };
}
