// The screenshot scenes behind ?shot=start|play|dim|breathe&seed=7. Each one
// sets the real puzzle state directly — the same rings, the same stars, the
// same dusk a player would reach — then freezes it, so a headless shot
// always catches exactly that frame. The framing never moves between the
// first three shots: only the light, the lit stars and the moon's eyes change.

import { BEAM_ANGLE, RING_RADII, TOTAL_STARS } from './config.js';
import { SCREEN_BREATHE, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

/** Turn one ring so the star at `starIndex` sits exactly on the moonbeam. */
function alignStar(world, ringIndex, starIndex) {
  const ring = world.state.rings[ringIndex];
  ring.angle = BEAM_ANGLE - ring.stars[starIndex].offset;
}

/** Wake `count` stars by aligning them to the beam, then settle the dusk. */
function wakeStars(world, count) {
  let woken = 0;
  outer: for (let starIndex = 0; starIndex < world.state.rings[0].stars.length; starIndex += 1) {
    for (let ringIndex = 0; ringIndex < world.state.rings.length; ringIndex += 1) {
      if (woken >= count) break outer;
      alignStar(world, ringIndex, starIndex);
      // Wake it now, before the next alignment turns this ring away:
      // a lit star stays lit, so each alignment banks its star.
      world.checkWake();
      woken += 1;
    }
  }
  world.state.dusk = world.state.awakeCount / TOTAL_STARS;
}

export function stageShot(name, world) {
  world.reset();
  if (name === 'play') {
    // Mid-session: three stars awake, the sky already cooling.
    wakeStars(world, 3);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'dim') {
    // Nearly the end: eight stars awake, very dim, the moon almost asleep.
    wakeStars(world, 8);
    return { screen: SCREEN_PLAY };
  }
  if (name === 'breathe') {
    // The closing cue: every star awake, second breath, breathing in.
    wakeStars(world, TOTAL_STARS);
    world.state.settled = true;
    world.state.breathIndex = 1;
    world.state.breathingIn = true;
    world.state.breathTime = 2.5;
    return { screen: SCREEN_BREATHE };
  }
  // Default: 'start' — the bright opening, no star awake, eyes wide open.
  return { screen: SCREEN_TITLE };
}

// Keep the radii import honest: the shots stage rings, and the ring sizes
// are part of the framing the screenshots promise.
void RING_RADII;
