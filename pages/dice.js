// Everything on the pages is drawn from the seed: which tasks, in which order, words, counts, colours, places.
// Do not add, remove or reorder a single call of the dice, word or task here or in tasks-*.js: every later draw
// of the same seed would change, and published results could no longer be compared. test/pages.test.js watches it.
const SEED = Q.get('seed') || '1';
const rng = (s) => {
  let h = 1779033703;
  for (const c of String(s)) {
    h = Math.imul(h ^ c.charCodeAt(0), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  return () => {
    h = Math.imul(h ^ (h >>> 16), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
};
let R = rng(SEED);
const int = (a, b) => a + Math.floor(R() * (b - a + 1));
const one = (list) => list[int(0, list.length - 1)];
const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = int(0, i);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const some = (list, n) => shuffle(list).slice(0, n);

const INK = {
  red: '#d92020',
  blue: '#1c5fd4',
  green: '#1f9d3a',
  orange: '#f08a00',
  purple: '#8b3fc4',
  yellow: '#f2c500',
  pink: '#ee6aa7',
  brown: '#8a5a2b',
  black: '#222',
  gray: '#9a9a9a',
};
const words = (text) => text.trim().split(/\s+/);
const NAMES = words(`Ana Ben Cem Dora Eli Fay Gus Hana Ivo Jude Kim Lars Mia Nils Olga Pia Quin Rosa Sven Tara
  Uma Vito Wen Yara Zoe`);
const TOWNS = words(`Cork Split Oslo Gdansk Lisbon Malmo Turin Basel Porto Riga Ghent Lyon Bergen Vilnius Graz`);
const THINGS = words(`lamp chair kettle rope mirror ladder carpet basket hammer pillow bottle candle drawer
  bucket clock`);
const WORDS = words(`river stone cloud winter garden silver market bridge forest candle harbor violin meadow
  copper lantern orchid falcon pepper marble thunder`);
const code = () => one(WORDS).toUpperCase() + '-' + int(1000, 9999);

/** A free place for something of this size on the 840 × 520 field, apart from what is already there. */
const at = (w, h, taken = [], gap = 12) => {
  for (let k = 0; k < 400; k++) {
    const x = int(6, 834 - w);
    const y = int(6, 514 - h);
    const free = (t) => x + w + gap < t.x || t.x + t.w + gap < x || y + h + gap < t.y || t.y + t.h + gap < y;
    if (taken.every(free)) {
      const r = { x, y, w, h };
      taken.push(r);
      return r;
    }
  }
  return { x: 6, y: 6, w, h };
};
const place = (e, r) => {
  e.style.position = 'absolute';
  e.style.left = r.x + 'px';
  e.style.top = r.y + 'px';
  e.style.width = r.w + 'px';
  e.style.height = r.h + 'px';
  return e;
};

const p = document.getElementById('p');
const say = (text) => {
  document.getElementById('title').textContent = text;
};

// How a page ends: 'done', 'failed' (no second try) or 'late'. Then the next one comes by itself.
let bad = 0;
const miss = (what) => {
  bad++;
  tell('miss', what);
};
let ended = false;
let now = null; // the task on this page
const began = performance.now();
const next = (how) => {
  if (ended) return;
  ended = true;
  const ms = Math.round(performance.now() - began);
  tell('over', { how, task: now.name, level: now.level, n: now.n, bad, ms });
  const u = new URLSearchParams(location.search);
  u.set('k', now.n + 1);
  setTimeout(() => {
    location.href = 'draw.html?' + u;
  }, 350);
};
const win = () => next('done');

/** A field with a Send button. It may be tried again; every wrong answer is counted. */
const send = (label, good) => {
  const row = el('p', {}, p);
  const field = el('input', {}, row);
  field.setAttribute('aria-label', label);
  const button = el('button', { textContent: 'Send' }, row);
  const note = el('span', {}, row);
  const go = () => {
    if (good(field.value.trim())) return win();
    miss({ v: field.value });
    note.textContent = ' Not right.';
  };
  button.onclick = go;
  field.onkeydown = (e) => {
    if (e.key === 'Enter') go();
  };
  return field;
};

/** The list of all tasks: level (1 easy … 5 nearly impossible), name, seconds until the page gives up, and the page. */
const TASKS = [];
const task = (level, name, sec, run) => TASKS.push({ level, name, sec, run });
