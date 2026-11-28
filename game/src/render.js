// Drawing only: the world's state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. The sky,
// the sleepy moon, the three rings and their stars are all drawn from the
// palette in config.js, so the whole scene cools and darkens with the dusk.
// Text is drawn after the dimming overlay, so it stays readable at night.

import {
  BEAM_ANGLE,
  BREATH_COUNT,
  BREATH_SECONDS,
  CANVAS_HEIGHT,
  CANVAS_WIDTH,
  CENTRE_X,
  CENTRE_Y,
  MAX_DIM_ALPHA,
  MOON_RADIUS,
  PALETTE,
  RING_RADII,
  TOTAL_STARS,
  blendRgb,
} from './config.js';
import { range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_BREATHE = 'breathe';
export const SCREEN_NIGHT = 'night';

/** Where the "Play again" button sits, so the loop can hit-test a tap. */
export const PLAY_AGAIN_BUTTON = { x: 540, y: 520, width: 200, height: 56 };

const SERIF = 'Georgia, "Times New Roman", serif';
const SANS = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export function createRenderer(canvas, random) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };

  // Ninety faint background stars, placed once from the seed.
  const skyStars = [];
  for (let index = 0; index < 90; index += 1) {
    skyStars.push({
      x: range(random, 0, CANVAS_WIDTH),
      y: range(random, 0, CANVAS_HEIGHT),
      radius: range(random, 0.6, 2.0),
      phase: range(random, 0, Math.PI * 2),
      speed: range(random, 0.4, 1.2),
    });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / CANVAS_WIDTH, height / CANVAS_HEIGHT);
    view.x = (width - CANVAS_WIDTH * view.scale) / 2;
    view.y = (height - CANVAS_HEIGHT * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, font) {
    context.font = `${size}px ${font || SANS}`;
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = 'alphabetic';
    context.fillText(value, x, y);
  }

  function drawSky(dusk, time) {
    const gradient = context.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
    gradient.addColorStop(0, blendRgb(PALETTE.skyTop.bright, PALETTE.skyTop.dim, dusk));
    gradient.addColorStop(1, blendRgb(PALETTE.skyBottom.bright, PALETTE.skyBottom.dim, dusk));
    context.fillStyle = gradient;
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    for (const star of skyStars) {
      const twinkle = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(time * star.speed + star.phase));
      context.globalAlpha = twinkle * (1 - dusk * 0.4);
      context.fillStyle = '#e8e6f5';
      context.beginPath();
      context.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
      context.fill();
    }
    context.globalAlpha = 1;
  }

  function drawBeam(dusk) {
    const length = 340;
    const endX = CENTRE_X + Math.cos(BEAM_ANGLE) * length;
    const endY = CENTRE_Y + Math.sin(BEAM_ANGLE) * length;
    const spread = 0.16;
    const gradient = context.createLinearGradient(CENTRE_X, CENTRE_Y, endX, endY);
    gradient.addColorStop(0, 'rgba(255,236,180,0.34)');
    gradient.addColorStop(1, 'rgba(255,236,180,0)');
    context.fillStyle = gradient;
    context.beginPath();
    context.moveTo(CENTRE_X, CENTRE_Y);
    context.arc(CENTRE_X, CENTRE_Y, length, BEAM_ANGLE - spread, BEAM_ANGLE + spread);
    context.closePath();
    context.fill();
    // A thin bright core down the middle of the beam.
    context.strokeStyle = `rgba(255,240,200,${0.5 - dusk * 0.2})`;
    context.lineWidth = 2;
    context.beginPath();
    context.moveTo(CENTRE_X + Math.cos(BEAM_ANGLE) * (MOON_RADIUS + 4), CENTRE_Y + Math.sin(BEAM_ANGLE) * (MOON_RADIUS + 4));
    context.lineTo(endX, endY);
    context.stroke();
  }

  function drawSparkle(x, y, size, color, glow) {
    context.save();
    if (glow > 0) {
      context.shadowColor = 'rgba(255,214,130,0.9)';
      context.shadowBlur = 18 * glow;
    }
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(x, y - size);
    context.quadraticCurveTo(x, y, x + size, y);
    context.quadraticCurveTo(x, y, x, y + size);
    context.quadraticCurveTo(x, y, x - size, y);
    context.quadraticCurveTo(x, y, x, y - size);
    context.fill();
    context.restore();
  }

  function drawRings(world, dusk) {
    const ringColor = blendRgb(PALETTE.ring.bright, PALETTE.ring.dim, dusk);
    const starColor = blendRgb(PALETTE.starDim.bright, PALETTE.starDim.dim, dusk);
    for (let ringIndex = 0; ringIndex < world.state.rings.length; ringIndex += 1) {
      const ring = world.state.rings[ringIndex];
      const selected = ringIndex === world.state.selectedRing;
      context.strokeStyle = ringColor;
      context.globalAlpha = selected ? 0.95 : 0.55;
      context.lineWidth = selected ? 3.5 : 2;
      context.beginPath();
      context.arc(CENTRE_X, CENTRE_Y, ring.radius, 0, Math.PI * 2);
      context.stroke();
      // Small tick marks around the ring, like a music-box dial.
      context.lineWidth = 1.5;
      for (let tick = 0; tick < 12; tick += 1) {
        const angle = (tick / 12) * Math.PI * 2;
        const inner = ring.radius - 6;
        context.beginPath();
        context.moveTo(CENTRE_X + Math.cos(angle) * inner, CENTRE_Y + Math.sin(angle) * inner);
        context.lineTo(CENTRE_X + Math.cos(angle) * ring.radius, CENTRE_Y + Math.sin(angle) * ring.radius);
        context.stroke();
      }
      context.globalAlpha = 1;
      // A small caret under the selected ring, so the player knows which
      // ring the arrow keys will turn.
      if (selected) {
        const caretY = CENTRE_Y + ring.radius + 16;
        context.fillStyle = ringColor;
        context.beginPath();
        context.moveTo(CENTRE_X - 8, caretY);
        context.lineTo(CENTRE_X + 8, caretY);
        context.lineTo(CENTRE_X, caretY + 9);
        context.closePath();
        context.fill();
      }
      for (const star of ring.stars) {
        const angle = ring.angle + star.offset;
        const x = CENTRE_X + Math.cos(angle) * ring.radius;
        const y = CENTRE_Y + Math.sin(angle) * ring.radius;
        if (star.awake) {
          const pulse = 1 + 0.12 * Math.sin(world.state.time * 1.6 + star.offset * 3);
          drawSparkle(x, y, 15 * pulse, `rgb(${PALETTE.starLit[0]},${PALETTE.starLit[1]},${PALETTE.starLit[2]})`, star.glow);
        } else {
          drawSparkle(x, y, 9, starColor, 0);
        }
      }
    }
  }

  function drawMoon(world, dusk) {
    const fullness = world.moonFullness();
    const openness = world.eyeOpenness();
    const moonColor = blendRgb(PALETTE.moon.bright, PALETTE.moon.dim, dusk);
    // The lit share of the disc: a slim crescent at the start, a round full
    // moon when every star is awake. The terminator is a soft vertical edge,
    // lit on the right, so the face can sit on the lit side and stay readable.
    const lit = 0.38 + 0.62 * fullness;
    const faceX = CENTRE_X + 38 * (1 - fullness);
    const faceY = CENTRE_Y;
    // The shadow's colour is the sky's colour halfway down the frame: the
    // dark side of the moon melts into the night behind it.
    const skyMid = [
      (PALETTE.skyTop.bright[0] + PALETTE.skyBottom.bright[0]) / 2,
      (PALETTE.skyTop.bright[1] + PALETTE.skyBottom.bright[1]) / 2,
      (PALETTE.skyTop.bright[2] + PALETTE.skyBottom.bright[2]) / 2,
    ];
    const skyMidDim = [
      (PALETTE.skyTop.dim[0] + PALETTE.skyBottom.dim[0]) / 2,
      (PALETTE.skyTop.dim[1] + PALETTE.skyBottom.dim[1]) / 2,
      (PALETTE.skyTop.dim[2] + PALETTE.skyBottom.dim[2]) / 2,
    ];
    const shadowColor = blendRgb(skyMid, skyMidDim, dusk);
    // Soft halo first, then the disc.
    const halo = context.createRadialGradient(CENTRE_X, CENTRE_Y, MOON_RADIUS * 0.6, CENTRE_X, CENTRE_Y, MOON_RADIUS * 2.1);
    halo.addColorStop(0, 'rgba(255,240,200,0.20)');
    halo.addColorStop(1, 'rgba(255,240,200,0)');
    context.fillStyle = halo;
    context.beginPath();
    context.arc(CENTRE_X, CENTRE_Y, MOON_RADIUS * 2.1, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = moonColor;
    context.beginPath();
    context.arc(CENTRE_X, CENTRE_Y, MOON_RADIUS, 0, Math.PI * 2);
    context.fill();
    // The terminator: dark on the left, fading to the lit disc on the right.
    // Clipped to the disc, so no dark paint lands on the sky.
    context.save();
    context.beginPath();
    context.arc(CENTRE_X, CENTRE_Y, MOON_RADIUS, 0, Math.PI * 2);
    context.clip();
    const terminator = context.createLinearGradient(CENTRE_X - MOON_RADIUS, 0, CENTRE_X + MOON_RADIUS, 0);
    const edge = 1 - lit;
    terminator.addColorStop(0, shadowColor);
    terminator.addColorStop(Math.max(0, edge), shadowColor);
    terminator.addColorStop(Math.min(1, edge + 0.14), 'rgba(0,0,0,0)');
    terminator.addColorStop(1, 'rgba(0,0,0,0)');
    context.fillStyle = terminator;
    context.fillRect(CENTRE_X - MOON_RADIUS, CENTRE_Y - MOON_RADIUS, MOON_RADIUS * 2, MOON_RADIUS * 2);
    context.restore();
    // A little blue nightcap on the lit side, tilted, with a pompom.
    context.save();
    context.translate(faceX - 2, faceY - 54);
    context.rotate(0.45);
    context.fillStyle = blendRgb([96, 110, 178], [58, 66, 120], dusk);
    context.beginPath();
    context.moveTo(-26, 10);
    context.quadraticCurveTo(-20, -26, 6, -24);
    context.quadraticCurveTo(22, -22, 30, -6);
    context.quadraticCurveTo(12, 2, -8, 8);
    context.closePath();
    context.fill();
    context.fillStyle = '#e8e6f5';
    context.beginPath();
    context.arc(32, -6, 7, 0, Math.PI * 2);
    context.fill();
    context.restore();
    // The face: eyes that slowly close, a small sleepy smile.
    const eyeY = faceY - 6;
    const faceColor = '#2c2a44';
    context.strokeStyle = faceColor;
    context.fillStyle = faceColor;
    context.lineWidth = 2.5;
    for (const side of [-1, 1]) {
      const eyeX = faceX + side * 18;
      if (openness > 0.35) {
        context.beginPath();
        context.ellipse(eyeX, eyeY, 7, 3 + openness * 6, 0, 0, Math.PI * 2);
        context.fill();
        if (openness > 0.7) {
          context.fillStyle = '#ffffff';
          context.beginPath();
          context.arc(eyeX + 2, eyeY - 2, 1.8, 0, Math.PI * 2);
          context.fill();
          context.fillStyle = faceColor;
        }
      } else {
        // Closed: a soft downward curve, like a sleeping eyelid.
        context.beginPath();
        context.arc(eyeX, eyeY - 2, 8, Math.PI * 0.15, Math.PI * 0.85);
        context.stroke();
      }
    }
    context.beginPath();
    context.arc(faceX, faceY + 18, 12, Math.PI * 0.2, Math.PI * 0.8);
    context.stroke();
    // Faint blush while the moon is still awake.
    if (openness > 0.2) {
      context.globalAlpha = 0.25 * openness;
      context.fillStyle = '#e8a0a0';
      for (const side of [-1, 1]) {
        context.beginPath();
        context.arc(faceX + side * 34, faceY + 12, 7, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
    }
  }

  function drawDimOverlay(dusk) {
    if (dusk <= 0) return;
    context.fillStyle = `rgba(3,5,18,${(dusk * MAX_DIM_ALPHA).toFixed(3)})`;
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const vignette = context.createRadialGradient(
      CENTRE_X, CENTRE_Y, CANVAS_HEIGHT * 0.35, CENTRE_X, CENTRE_Y, CANVAS_HEIGHT * 0.85,
    );
    vignette.addColorStop(0, 'rgba(3,5,18,0)');
    vignette.addColorStop(1, `rgba(3,5,18,${(0.25 * dusk).toFixed(3)})`);
    context.fillStyle = vignette;
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }

  function drawProgress(world, dusk) {
    const color = blendRgb(PALETTE.text.bright, PALETTE.text.dim, dusk);
    const soft = blendRgb(PALETTE.textSoft.bright, PALETTE.textSoft.dim, dusk);
    text(`${world.state.awakeCount} of ${TOTAL_STARS} stars awake`, 36, 52, 26, color, 'left');
    text('drag a ring, or ↑ ↓ to choose · ← → to turn', 36, 84, 17, soft, 'left');
  }

  function drawTitle(world, dusk) {
    // A soft panel behind the title so it reads over the outer ring.
    context.fillStyle = 'rgba(8,10,26,0.42)';
    context.beginPath();
    context.roundRect(300, 44, 680, 148, 18);
    context.fill();
    const color = blendRgb(PALETTE.text.bright, PALETTE.text.dim, dusk);
    const soft = blendRgb(PALETTE.textSoft.bright, PALETTE.textSoft.dim, dusk);
    text('Lullock', CENTRE_X, 118, 72, color, 'center', SERIF);
    text('the bedtime puzzle that dims you to sleep', CENTRE_X, 158, 22, soft, 'center', SERIF);
    text('Turn each ring until its stars meet the moonbeam.', CENTRE_X, 668, 20, soft, 'center');
    text('No score. No timer. Nothing to lose.  Press Space or click to begin.', CENTRE_X, 696, 20, color, 'center');
  }

  function drawBreathing(world, dusk) {
    // The dial fades into the background while the breathing circle leads.
    context.fillStyle = `rgba(6,8,24,${(0.35 + dusk * 0.3).toFixed(3)})`;
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const phase = world.state.breathTime / BREATH_SECONDS;
    const radius = world.state.breathingIn ? 95 + 75 * phase : 170 - 75 * phase;
    const glow = context.createRadialGradient(CENTRE_X, CENTRE_Y, radius * 0.4, CENTRE_X, CENTRE_Y, radius * 1.25);
    glow.addColorStop(0, 'rgba(255,220,150,0.30)');
    glow.addColorStop(1, 'rgba(255,220,150,0)');
    context.fillStyle = glow;
    context.beginPath();
    context.arc(CENTRE_X, CENTRE_Y, radius * 1.25, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = 'rgba(255,228,170,0.9)';
    context.lineWidth = 3;
    context.beginPath();
    context.arc(CENTRE_X, CENTRE_Y, radius, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = 'rgba(255,228,170,0.10)';
    context.beginPath();
    context.arc(CENTRE_X, CENTRE_Y, radius, 0, Math.PI * 2);
    context.fill();
    const color = blendRgb(PALETTE.text.bright, PALETTE.text.dim, dusk);
    const soft = blendRgb(PALETTE.textSoft.bright, PALETTE.textSoft.dim, dusk);
    const words = world.state.breathingIn ? 'Breathe in...' : 'Breathe out...';
    text(words, CENTRE_X, CENTRE_Y + 14, 56, color, 'center', SERIF);
    text(`breath ${Math.min(world.state.breathIndex + 1, BREATH_COUNT)} of ${BREATH_COUNT}`, CENTRE_X, 620, 20, soft, 'center');
    text('all nine stars are awake — the night is yours now', CENTRE_X, 652, 18, soft, 'center');
  }

  function drawNight(world, dusk) {
    context.fillStyle = `rgba(5,7,22,${(0.45 + dusk * 0.25).toFixed(3)})`;
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const color = blendRgb(PALETTE.text.bright, PALETTE.text.dim, dusk);
    const soft = blendRgb(PALETTE.textSoft.bright, PALETTE.textSoft.dim, dusk);
    text('Good night', CENTRE_X, 300, 76, color, 'center', SERIF);
    text('all nine stars are awake, and the moon is asleep', CENTRE_X, 352, 22, soft, 'center');
    text('sleep well — the dial will be here tomorrow', CENTRE_X, 386, 22, soft, 'center');
    // The soft "Play again" button.
    const button = PLAY_AGAIN_BUTTON;
    context.fillStyle = 'rgba(255,220,150,0.16)';
    context.strokeStyle = 'rgba(255,228,170,0.75)';
    context.lineWidth = 2;
    context.beginPath();
    context.roundRect(button.x, button.y, button.width, button.height, 28);
    context.fill();
    context.stroke();
    text('Play again', CENTRE_X, button.y + 37, 24, color, 'center');
  }

  function drawPaused(dusk) {
    context.fillStyle = 'rgba(5,7,22,0.55)';
    context.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
    const color = blendRgb(PALETTE.text.bright, PALETTE.text.dim, dusk);
    const soft = blendRgb(PALETTE.textSoft.bright, PALETTE.textSoft.dim, dusk);
    text('Paused', CENTRE_X, 340, 56, color, 'center', SERIF);
    text('the moon will wait for you', CENTRE_X, 386, 22, soft, 'center');
    text('press P to go on', CENTRE_X, 424, 20, soft, 'center');
  }

  /** Paint one frame: the night, the dial, the dimming, then the screen's words. */
  function draw(world, screen) {
    const dusk = world.state.dusk;
    const time = world.state.time;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = '#0a0e22';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawSky(dusk, time);
    drawBeam(dusk);
    drawRings(world, dusk);
    drawMoon(world, dusk);
    drawDimOverlay(dusk);
    if (screen === SCREEN_TITLE) {
      drawTitle(world, dusk);
      drawProgress(world, dusk);
      return;
    }
    if (screen === SCREEN_BREATHE) {
      drawBreathing(world, dusk);
      return;
    }
    if (screen === SCREEN_NIGHT) {
      drawNight(world, dusk);
      return;
    }
    drawProgress(world, dusk);
    if (screen === SCREEN_PAUSED) drawPaused(dusk);
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw };
}
