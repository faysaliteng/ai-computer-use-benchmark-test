'use strict';
// Two kinds of dice. Both give the same throws for the same seed, on every computer and in every version of Node.
const crypto = require('node:crypto');

/** Small dice for the calendar, the mails and the cut of the film. */
function dice(seed) {
  let h = 2166136261;
  for (const c of String(seed)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  let a = h >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const pick = (list) => list[Math.floor(next() * list.length)];
  const int = (from, to) => from + Math.floor(next() * (to - from + 1));
  const mix = (list) => {
    const all = [...list];
    for (let i = all.length - 1; i > 0; i--) {
      const j = Math.floor(next() * (i + 1));
      [all[i], all[j]] = [all[j], all[i]];
    }
    return all;
  };
  return { next, pick, int, mix };
}

/**
 * The dice of Python's `random.Random(text)`: the Mersenne Twister, seeded the way Python does it for a text.
 * The files of this test were first made with Python. With the same dice an old seed still gives the same files,
 * and nobody needs Python for it.
 */
class PythonRandom {
  constructor(text) {
    const bytes = Buffer.from(text, 'utf8');
    let number = BigInt(
      '0x' + Buffer.concat([bytes, crypto.createHash('sha512').update(bytes).digest()]).toString('hex'),
    );
    const key = [];
    for (; number; number >>= 32n) key.push(Number(number & 0xffffffffn));
    const s = new Uint32Array(624);
    s[0] = 19650218;
    for (let i = 1; i < 624; i++) s[i] = Math.imul(1812433253, s[i - 1] ^ (s[i - 1] >>> 30)) + i;
    let i = 1;
    const step = () => {
      if (++i < 624) return;
      s[0] = s[623];
      i = 1;
    };
    for (let k = 0; k < Math.max(624, key.length); k++) {
      const j = k % key.length;
      s[i] = (s[i] ^ Math.imul(s[i - 1] ^ (s[i - 1] >>> 30), 1664525)) + key[j] + j;
      step();
    }
    for (let k = 0; k < 623; k++) {
      s[i] = (s[i] ^ Math.imul(s[i - 1] ^ (s[i - 1] >>> 30), 1566083941)) - i;
      step();
    }
    s[0] = 0x80000000;
    Object.assign(this, { s, at: 624 });
  }
  /** 32 bits. */
  word() {
    const { s } = this;
    if (this.at === 624) {
      for (let i = 0; i < 624; i++) {
        const y = (s[i] & 0x80000000) | (s[(i + 1) % 624] & 0x7fffffff);
        s[i] = s[(i + 397) % 624] ^ (y >>> 1) ^ (y & 1 ? 0x9908b0df : 0);
      }
      this.at = 0;
    }
    let y = s[this.at++];
    y ^= y >>> 11;
    y ^= (y << 7) & 0x9d2c5680;
    y ^= (y << 15) & 0xefc60000;
    return (y ^ (y >>> 18)) >>> 0;
  }
  below(n) {
    const bits = 32 - Math.clz32(n);
    for (;;) {
      const r = this.word() >>> (32 - bits);
      if (r < n) return r;
    }
  }
  range(from, to) {
    return from + this.below(to - from);
  }
  choice(list) {
    return list[this.below(list.length)];
  }
  /** Python's way for short lists: take one out, and put the last one into its place. */
  sample(list, n) {
    const pool = [...list];
    return Array.from({ length: n }, (_, i) => {
      const j = this.below(pool.length - i);
      const one = pool[j];
      pool[j] = pool[pool.length - i - 1];
      return one;
    });
  }
}

module.exports = { dice, PythonRandom };
