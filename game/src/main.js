// Boot and the one loop: input is read every frame, the world advances in
// small fixed steps, and the renderer paints what is there. The session
// moves through five screens — title, play, paused, the breathing cue, and
// good night — and nothing here hurries: the loop only ever turns a ring,
// eases the dusk, or breathes.
//
// ?seed=N fixes the sky's background stars. ?shot=start|play|dim|breathe
// (with &seed=N) stages that scene instead of running the loop, paints it
// twice and sets window.__shotReady for a screenshot.
import { TOTAL_STARS } from './config.js';
import { makeRng } from './random.js';
import { createWorld, EVENT_ALL_AWAKE, EVENT_WOKE } from './world.js';
import { createAudio } from './audio.js';
import { createInput } from './input.js';
import {
  PLAY_AGAIN_BUTTON,
  SCREEN_BREATHE,
  SCREEN_NIGHT,
  SCREEN_PAUSED,
  SCREEN_PLAY,
  SCREEN_TITLE,
  createRenderer,
} from './render.js';
import { stageShot } from './shots.js';

/** The simulation's fixed step, in seconds: 60 updates a second. */
const STEP = 1 / 60;
/** The longest frame the loop catches up on; a longer stall is dropped. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 7;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
let screen = SCREEN_TITLE;
const world = createWorld();
const audio = createAudio();
const renderer = createRenderer(canvas, makeRng(seed));

// A small read-only handle for automated playtests (and for anyone curious
// in the devtools console): the live world and the screen.
window.__lullock = { world, screen: () => screen };

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let accumulator = 0;
  let last = performance.now();
  let lastBreathWasIn = true;

  function announce(message) {
    status.textContent = message;
  }

  function beginSession() {
    world.reset();
    audio.ensureStarted();
    audio.setDusk(0);
    screen = SCREEN_PLAY;
    announce('Playing. Turn a ring until its stars meet the moonbeam.');
  }

  function beginBreathing() {
    screen = SCREEN_BREATHE;
    lastBreathWasIn = true;
    audio.breatheTone(true, 0);
    announce('All nine stars are awake. Breathe in, slowly.');
  }

  function endNight() {
    screen = SCREEN_NIGHT;
    announce('Good night. All nine stars are awake.');
  }

  function playAgain() {
    beginSession();
  }

  const input = createInput(canvas, {
    onConfirm() {
      audio.ensureStarted();
      if (screen === SCREEN_TITLE) beginSession();
      else if (screen === SCREEN_NIGHT) playAgain();
      else if (screen === SCREEN_PAUSED) screen = SCREEN_PLAY;
    },
    onPause() {
      if (screen === SCREEN_PLAY) {
        screen = SCREEN_PAUSED;
        announce('Paused. The moon will wait for you.');
      } else if (screen === SCREEN_PAUSED) {
        screen = SCREEN_PLAY;
        announce('Playing.');
      }
    },
    onSelectRing(step) {
      world.selectRing(step);
    },
    onSelectRingTo(ring) {
      world.state.selectedRing = ring;
    },
    onDragTurn(ring, delta) {
      audio.ensureStarted();
      if (screen === SCREEN_TITLE) beginSession();
      if (screen !== SCREEN_PLAY) return;
      world.turnRing(ring, delta);
      const events = world.checkWake();
      if (events & EVENT_WOKE) {
        audio.chime();
        audio.setDusk(world.state.dusk);
      }
      if (events & EVENT_ALL_AWAKE) beginBreathing();
    },
    onTap(x, y) {
      audio.ensureStarted();
      if (screen === SCREEN_TITLE) {
        beginSession();
        return;
      }
      if (screen === SCREEN_NIGHT) {
        const button = PLAY_AGAIN_BUTTON;
        if (x >= button.x && x <= button.x + button.width && y >= button.y && y <= button.y + button.height) {
          playAgain();
        }
      }
    },
  });

  function stepWorld() {
    const breathing = screen === SCREEN_BREATHE;
    const turn = screen === SCREEN_PLAY ? input.direction() : 0;
    const events = world.step(STEP, turn, breathing);
    if (events & EVENT_WOKE) {
      audio.chime();
      audio.setDusk(world.state.dusk);
      announce(`${world.state.awakeCount} of ${TOTAL_STARS} stars awake.`);
    }
    if (events & EVENT_ALL_AWAKE && screen === SCREEN_PLAY) beginBreathing();
    // Belt and braces: the settled flag itself starts the breathing cue,
    // so the transition can never be missed however the last star woke.
    if (world.state.settled && screen === SCREEN_PLAY) beginBreathing();
    if (breathing) {
      if (world.state.breathingIn !== lastBreathWasIn) {
        lastBreathWasIn = world.state.breathingIn;
        if (!world.breathingDone()) {
          audio.breatheTone(world.state.breathingIn, 0);
          announce(world.state.breathingIn ? 'Breathe in...' : 'Breathe out...');
        }
      }
      if (world.breathingDone()) endNight();
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    if (screen === SCREEN_PLAY || screen === SCREEN_BREATHE || screen === SCREEN_TITLE) {
      while (accumulator >= STEP) {
        stepWorld();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen);
  }

  // Leaving the tab pauses a running session rather than letting it drift.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  announce('Lullock. Press Space or click to begin.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
