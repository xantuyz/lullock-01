// Sound, synthesized only: a soft pad chord that hums underneath the whole
// session and a gentle pentatonic chime each time a star wakes. Nothing is
// loaded from a file. Audio starts only after the player's first gesture,
// because browsers block sound before then, and the master volume follows
// the dusk — the deeper the night, the quieter everything gets.

import { BREATH_SECONDS, CHIME_FREQUENCIES, PAD_FREQUENCIES } from './config.js';

export function createAudio() {
  let context = null;
  let master = null;
  let padGain = null;
  let started = false;
  let chimeIndex = 0;

  /** Build the audio graph on the first gesture; safe to call more than once. */
  function ensureStarted() {
    if (started) {
      if (context && context.state === 'suspended') void context.resume();
      return;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.9;
      master.connect(context.destination);
      padGain = context.createGain();
      padGain.gain.value = 0;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      filter.connect(padGain);
      padGain.connect(master);
      // One slow oscillator per chord tone, each fading in over four seconds.
      for (const frequency of PAD_FREQUENCIES) {
        const voice = context.createOscillator();
        voice.type = 'sine';
        voice.frequency.value = frequency;
        const voiceGain = context.createGain();
        voiceGain.gain.value = 0.05;
        voice.connect(voiceGain);
        voiceGain.connect(filter);
        voice.start();
      }
      // A second, slower voice an octave down gives the pad its warmth.
      const low = context.createOscillator();
      low.type = 'triangle';
      low.frequency.value = PAD_FREQUENCIES[0] / 2;
      const lowGain = context.createGain();
      lowGain.gain.value = 0.04;
      low.connect(lowGain);
      lowGain.connect(filter);
      low.start();
      padGain.gain.linearRampToValueAtTime(0.5, context.currentTime + 4);
      started = true;
    } catch {
      // No audio device, or the browser refused: the game stays silent.
      context = null;
    }
  }

  /** A single chime, climbing the pentatonic scale one note per star. */
  function chime() {
    if (!context || !master) return;
    if (context.state === 'suspended') void context.resume();
    const frequency = CHIME_FREQUENCIES[chimeIndex % CHIME_FREQUENCIES.length];
    chimeIndex += 1;
    const voice = context.createOscillator();
    voice.type = 'sine';
    voice.frequency.value = frequency;
    const gain = context.createGain();
    const now = context.currentTime;
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.4);
    voice.connect(gain);
    gain.connect(master);
    voice.start(now);
    voice.stop(now + 2.5);
  }

  /** The pad thins out as dusk deepens; the chime stays audible over it. */
  function setDusk(dusk) {
    if (!context || !padGain) return;
    const level = 0.5 * (1 - 0.55 * dusk);
    padGain.gain.setTargetAtTime(level, context.currentTime, 0.8);
  }

  /** A low breath tone that swells while breathing in and falls while out. */
  function breatheTone(breathingIn, phase) {
    if (!context || !master) return;
    const voice = context.createOscillator();
    voice.type = 'sine';
    voice.frequency.value = breathingIn ? 174.61 : 146.83;
    const gain = context.createGain();
    const now = context.currentTime;
    const swell = 0.05 + 0.06 * Math.sin(Math.PI * phase);
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(swell, now + 0.4);
    gain.gain.linearRampToValueAtTime(0, now + BREATH_SECONDS);
    voice.connect(gain);
    gain.connect(master);
    voice.start(now);
    voice.stop(now + BREATH_SECONDS + 0.1);
  }

  return { ensureStarted, chime, setDusk, breatheTone };
}
