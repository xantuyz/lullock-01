// Keyboard and pointer input for the Moon Dial. Held arrow keys turn the
// selected ring; Up/Down (or Tab) choose a ring; dragging a ring with the
// mouse turns it directly, following the pointer around the moon. One-shot
// presses are handed to the caller as hooks, so the loop never misses one.

import { CENTRE_X, CENTRE_Y, RING_RADII } from './config.js';

export function createInput(canvas, hooks) {
  let leftHeld = false;
  let rightHeld = false;
  let draggingRing = -1;
  let lastPointerAngle = 0;

  function logicalPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  function angleAroundCentre(point) {
    return Math.atan2(point.y - CENTRE_Y, point.x - CENTRE_X);
  }

  function ringNear(point) {
    const distance = Math.hypot(point.x - CENTRE_X, point.y - CENTRE_Y);
    let best = -1;
    let bestGap = 34;
    for (let index = 0; index < RING_RADII.length; index += 1) {
      const gap = Math.abs(distance - RING_RADII[index]);
      if (gap < bestGap) {
        bestGap = gap;
        best = index;
      }
    }
    return best;
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') {
      leftHeld = true;
      event.preventDefault();
    } else if (event.code === 'ArrowRight' || event.code === 'KeyD') {
      rightHeld = true;
      event.preventDefault();
    } else if (event.code === 'ArrowUp' || event.code === 'Tab') {
      if (!event.repeat) hooks.onSelectRing(-1);
      event.preventDefault();
    } else if (event.code === 'ArrowDown') {
      if (!event.repeat) hooks.onSelectRing(1);
      event.preventDefault();
    } else if (event.code === 'Space' || event.code === 'Enter') {
      if (!event.repeat) hooks.onConfirm();
      event.preventDefault();
    } else if (event.code === 'KeyP' || event.code === 'Escape') {
      if (!event.repeat) hooks.onPause();
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    if (event.code === 'ArrowLeft' || event.code === 'KeyA') leftHeld = false;
    else if (event.code === 'ArrowRight' || event.code === 'KeyD') rightHeld = false;
  });
  window.addEventListener('blur', () => {
    leftHeld = false;
    rightHeld = false;
    draggingRing = -1;
  });

  // A long press on the canvas should never open the browser's menu.
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  canvas.addEventListener('pointerdown', (event) => {
    const point = logicalPoint(event);
    const ring = ringNear(point);
    if (ring >= 0) {
      draggingRing = ring;
      lastPointerAngle = angleAroundCentre(point);
      hooks.onSelectRingTo(ring);
    }
    hooks.onTap(point.x, point.y);
  });
  canvas.addEventListener('pointermove', (event) => {
    if (draggingRing < 0) return;
    const point = logicalPoint(event);
    const angle = angleAroundCentre(point);
    let delta = angle - lastPointerAngle;
    while (delta > Math.PI) delta -= Math.PI * 2;
    while (delta < -Math.PI) delta += Math.PI * 2;
    lastPointerAngle = angle;
    hooks.onDragTurn(draggingRing, delta);
  });
  function endDrag() {
    draggingRing = -1;
  }
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('pointerleave', endDrag);

  return {
    /** -1 to turn the selected ring left, 1 right, 0 still. */
    direction() {
      return (rightHeld ? 1 : 0) - (leftHeld ? 1 : 0);
    },
  };
}
