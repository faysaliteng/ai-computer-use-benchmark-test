'use strict';
require('./no-screen.js');
const test = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { open } = require('./fake-browser.js');
const { play, PLAY } = require('./solve-pages.js');
const { solveOffice } = require('./solve-office.js');
const { serve, pagesOf, officeOf, inFront, SAY, FIRST } = require('../lib/pages.js');
const old = require('./fixtures/draws.json');

const PAGES = path.join(__dirname, '..', 'pages');
const page = (query) => {
  const p = open(path.join(PAGES, 'draw.html'), { level: 'mix', count: 30, ...query });
  p.advance(150); // the page tells the referee what it is
  return p;
};
const office = (seed, jobs = 7) => open(path.join(PAGES, 'work.html'), { seed, jobs });

test('a seed gives the draw it always gave: 30 and 26 pages', () => {
  // The digests were made with the pages as they were on the day of the published race. A digest covers
  // everything on the page: every element, its place, colour, text and value.
  for (const [name, pages] of Object.entries(old.pages)) {
    const [seed, count] = name.split('/');
    const only = count === '26' ? { only: FIRST.join(',') } : {};
    pages.forEach((was, k) => {
      const p = page({ seed, count, k, ...only });
      const { task, level } = p.told.find((x) => x.k === 'task');
      assert.deepStrictEqual(
        [task, level, p.ids.title.textContent, p.digest()],
        was,
        `${name}, page ${k + 1}`,
      );
    });
  }
});

test('a seed gives the office it always gave', () => {
  for (const [seed, was] of Object.entries(old.office)) {
    const p = office(seed);
    assert.deepStrictEqual([p.ids.jobs.children.map((x) => x.textContent), p.digest()], was, seed);
  }
});

test('every task comes once in 30 pages, and another seed gives another order', () => {
  const names = (seed) =>
    Array.from({ length: 30 }, (_, k) => page({ seed, k }).told.find((x) => x.k === 'task').task);
  assert.deepStrictEqual(names('a').sort(), Object.keys(PLAY).sort());
  assert.notDeepStrictEqual(names('a'), names('b'));
  assert.strictEqual(FIRST.length, 26);
});

test('--level gives only tasks of that level', () => {
  for (let level = 1; level <= 5; level++)
    assert.strictEqual(page({ seed: 'x', level, k: 3 }).value('now.level'), level);
});

for (const name of Object.keys(PLAY))
  test(`the judge of "${name}": right counts, wrong does not`, () => {
    let seen = 0;
    for (const seed of ['one', 'two', 'three', 'four', 'five', 'six'])
      for (let k = 0; k < 30; k++) {
        if (page({ seed, k }).value('now.name') !== name) continue;
        seen++;
        for (const ok of [true, false]) {
          const p = page({ seed, k });
          play(p, ok);
          const [result] = pagesOf(p.told);
          assert.strictEqual(
            result.right,
            ok,
            `seed ${seed}, page ${k + 1}, played ${ok ? 'right' : 'wrong'}`,
          );
          assert.strictEqual(result.name, name);
          assert.ok(p.left.includes(`k=${k + 1}`), 'the next page comes by itself');
        }
      }
    assert.strictEqual(seen, 6);
  });

test('the judge of the office: every kind of job, right and wrong', () => {
  const kinds = new Set();
  for (let i = 0; i < 12; i++) {
    const p = office(`office${i}`, 8);
    solveOffice(p);
    const all = officeOf(p.told);
    assert.deepStrictEqual(
      [all.right, all.of, all.wrong],
      [p.ids.jobs.children.length, all.of, []],
      `office${i}`,
    );

    // Now the same office with one job left out, each in its turn.
    const { jobs } = p.told.find((x) => x.k === 'finish');
    jobs.forEach((kind, leave) => {
      const q = office(`office${i}`, 8);
      solveOffice(q, leave);
      const one = officeOf(q.told);
      assert.strictEqual(one.right, all.of - 1, `office${i} without ${kind}: ${one.wrong}`);
      kinds.add(kind);
    });
  }
  assert.deepStrictEqual([...kinds].sort(), [
    'board',
    'cheap',
    'meet',
    'reply',
    'settings',
    'spam',
    'status',
    'sum',
  ]);
});

test('the office: more than was asked is wrong, and without Finish there is no result', () => {
  const p = office('more');
  assert.strictEqual(officeOf(p.told), null);
  p.value("S.mails.find((m) => !/^Prize/.test(m.from)).box = 'gone'");
  solveOffice(p);
  const { right, of } = officeOf(p.told);
  assert.ok(right < of);
});

test('a page that is loaded anew keeps its clock', () => {
  const told = [
    { t: 1000, k: 'task', task: 'table', level: 3, n: 0 },
    { t: 9000, k: 'task', task: 'table', level: 3, n: 0 },
    { t: 11000, k: 'over', how: 'done', task: 'table', level: 3, n: 0, bad: 1, ms: 2000 },
  ];
  assert.deepStrictEqual(pagesOf(told), [{ name: 'table', level: 3, right: true, seconds: 10, wrong: 1 }]);
});

test('the server: pages, packets, nothing else', async () => {
  const s = await serve();
  const at = `http://127.0.0.1:${s.port}`;
  try {
    for (const [file, type] of [
      ['start.html', 'text/html'],
      ['work.html', 'text/html'],
      ['dice.js', 'text/javascript'],
    ]) {
      const r = await fetch(`${at}/${file}?seed=x`);
      assert.strictEqual(r.status, 200);
      assert.ok(r.headers.get('content-type').startsWith(type));
    }
    for (const no of ['favicon.ico', '../package.json', '..%2Fpackage.json', 'bench.js', ''])
      assert.strictEqual((await fetch(`${at}/${no}`)).status, 204, no);
    const wait = s.wait((x) => x.k === 'all');
    assert.strictEqual(await s.wait((x) => x.k === 'all', 20), false);
    await fetch(`${at}/log`, { method: 'POST', body: 'not JSON' });
    await fetch(`${at}/log`, { method: 'POST', body: '[{"k":"front"},{"k":"all"}]' });
    assert.strictEqual(await wait, true);
    assert.strictEqual(inFront(s.told), true);
    s.told.push({ k: 'behind' });
    assert.strictEqual(inFront(s.told), false);
  } finally {
    s.close();
  }
});

test('the sentences are the ones of the published runs', () => {
  assert.strictEqual(
    SAY.pages,
    'In the browser window "Test row", click Start and then do what each page asks, one page after the other, as fast as you can, until it says All finished. Use only that window.',
  );
  assert.strictEqual(
    SAY.office,
    'In the browser window "Test row", press Start, do everything the page asks for at its top, then press Finish. Use only that window.',
  );
});
