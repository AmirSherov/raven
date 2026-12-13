// Deterministic seeded randomness so every question id always produces the same question.
export function hashString(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return (h >>> 0) || 1;
}

export function makeRng(seed) {
  let a = typeof seed === 'string' ? hashString(seed) : seed >>> 0;
  const next = () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const rng = {
    next,
    int: (min, max) => Math.floor(next() * (max - min + 1)) + min,
    pick: (arr) => arr[Math.floor(next() * arr.length)],
    shuffle: (arr) => {
      const a2 = arr.slice();
      for (let i = a2.length - 1; i > 0; i--) {
        const j = Math.floor(next() * (i + 1));
        [a2[i], a2[j]] = [a2[j], a2[i]];
      }
      return a2;
    },
    sample: (arr, n) => rng.shuffle(arr).slice(0, n),
    nonzero: (min, max) => { let v = 0; while (v === 0) v = rng.int(min, max); return v; },
  };
  return rng;
}

// Put the correct choice among distractors, dedupe, shuffle. Returns { choices, answer }.
export function buildChoices(rng, correct, distractors, fallback) {
  const seen = new Set([String(correct)]);
  const out = [];
  for (const d of distractors) {
    const k = String(d);
    if (!seen.has(k) && out.length < 3) { seen.add(k); out.push(d); }
  }
  let n = 1;
  while (out.length < 3 && fallback) {
    const f = fallback(n++);
    if (!seen.has(String(f))) { seen.add(String(f)); out.push(f); }
    if (n > 50) break;
  }
  const all = rng.shuffle([correct, ...out]);
  return { choices: all.map(String), answer: all.findIndex((c) => String(c) === String(correct)) };
}
