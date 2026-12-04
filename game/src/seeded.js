// A small seeded random generator (mulberry32): the same seed lays out the
// same stars, asteroids and site yields, so a screenshot scene is repeatable
// and a shared seed is a fair run for two players.

export function createSeeded(seed) {
  let a = seed | 0;
  return function seeded() {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An integer in [min, max] from a seeded roll. */
export function rollInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick one entry of a list with a seeded roll. */
export function rollPick(random, list) {
  return list[Math.floor(random() * list.length)];
}
