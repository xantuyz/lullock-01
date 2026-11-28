// A tiny seeded random generator (mulberry32) so the night sky's background
// stars are the same on every run with the same seed, and so screenshots
// are reproducible.

export function makeRng(seed) {
  let state = seed >>> 0;
  return function next() {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

/** A number in [min, max) from the same seeded stream. */
export function range(rng, min, max) {
  return min + rng() * (max - min);
}
