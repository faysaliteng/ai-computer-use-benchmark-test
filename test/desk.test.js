'use strict';
require('./no-screen.js');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const web = require('../desk/web.js');
const { PythonRandom, dice } = require('../desk/random.js');
const { makeFiles } = require('../desk/files.js');
const { judge, paragraphsOf } = require('../desk/judge.js');
const { pack, unpack } = require('../desk/zip.js');
const { JOBS, verdict, longPrompt } = require('../desk/run.js');
const { solve } = require('./solve-desk.js');
const old = require('./fixtures/desk.json');

const fresh = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cua-test-'));

/** What the desk test prepares, without the pictures, the disk image and the apps. */
async function prepared(seed) {
  const folder = fresh();
  const applications = path.join(folder, 'Applications');
  fs.mkdirSync(applications);
  const server = await web.serve();
  server.set(seed);
  const files = makeFiles(folder, seed);
  return {
    folder,
    applications,
    server,
    files,
    web: server.state(),
    url: `http://127.0.0.1:${server.port}/`,
    cut: 4,
  };
}

test('the dice of Python, without Python', () => {
  // from Python 3.13: r = random.Random(seed); r.getrandbits(32), r.sample(…, 2), r.sample(…, 6), r.randrange(12, 96)
  const python = {
    'real1-1-word': [2116772963, [2, 3], [...'ecdfag'], 38],
    x: [2709212627, [3, 4], [...'bgdefc'], 69],
    'ä€': [2720529662, [2, 1], [...'dcfeba'], 62],
  };
  for (const [seed, want] of Object.entries(python)) {
    const r = new PythonRandom(seed);
    assert.deepStrictEqual(
      [r.word(), r.sample([1, 2, 3, 4, 5], 2), r.sample([...'abcdefgh'], 6), r.range(12, 96)],
      want,
    );
  }
});

test('a seed gives the mails, dates, files and sentences it always gave', () => {
  for (const [seed, was] of Object.entries(old)) {
    const { mails, events, say, want } = web.draw(seed);
    const folder = fresh();
    const files = makeFiles(folder, seed);
    const read = (name) => fs.readFileSync(path.join(folder, name), 'utf8');
    const now = {
      web: { mails, events, say, want },
      say: files.say,
      hours: read('write/hours.csv'),
      cart: read('fix/cart.js'),
      test: read('fix/test.js'),
      document: unpack(fs.readFileSync(path.join(folder, 'offer.docx')), 'word/document.xml'),
      cut: 3 + dice(`${seed}cut`).int(0, 2),
    };
    assert.deepStrictEqual(JSON.parse(JSON.stringify(now)), was, seed);
  }
});

for (const job of ['calendar', 'meeting', 'mail', 'install', 'write', 'fix', 'word'])
  test(`the judge of "${job}": right counts, wrong and nothing do not`, async () => {
    for (const seed of ['d1', 'd2', 'd3'])
      for (const how of ['right', 'wrong', 'nothing']) {
        const t = await prepared(`${seed}-1-${job}`);
        try {
          if (how !== 'nothing') await solve[job](t, how === 'right');
          const { right, got } = verdict(job, t);
          assert.strictEqual(right, how === 'right', `${seed}, ${how}: ${got}`);
          assert.strictEqual(typeof got, 'string');
        } finally {
          t.server.close();
        }
      }
  });

test('the long test: two events in one calendar are judged one by one', async () => {
  const t = await prepared('d1-long');
  try {
    await solve.calendar(t, true);
    assert.deepStrictEqual(
      [verdict('calendar', t, true).right, verdict('meeting', t, true).right],
      [true, false],
    );
    await solve.meeting(t, true);
    assert.deepStrictEqual(
      [verdict('calendar', t, true).right, verdict('meeting', t, true).right],
      [true, true],
    );
    assert.strictEqual(
      verdict('calendar', t).right,
      false,
      'in the short test a second event is one too many',
    );
  } finally {
    t.server.close();
  }
});

test('the mail job: a deleted mail, a second answer or the wrong address make it wrong', async () => {
  const wrong = [
    (t) => fetch(`${t.url}api/delete`, { method: 'POST', body: '{"id":1}' }),
    (t) => solve.mail(t, true),
    (t) => (t.web.sent[0].to = 'shop@example.com'),
  ];
  for (const spoil of wrong) {
    const t = await prepared('d2');
    try {
      await solve.mail(t, true);
      assert.strictEqual(verdict('mail', t).right, true);
      await spoil(t);
      assert.strictEqual(verdict('mail', t).right, false);
    } finally {
      t.server.close();
    }
  }
});

test('the Word judge sees every small thing', () => {
  const folder = fresh();
  const { want } = makeFiles(folder, 'd3');
  const { old: name, now, wrong, total, plain } = want.word;
  const safe = (x) => x.replaceAll('&', '&amp;');
  const document = unpack(want.first, 'word/document.xml');
  const bold = [`<w:sz w:val="28"/></w:rPr><w:t xml:space="preserve">${plain}<`, '$&'];
  const done = document
    .replaceAll(safe(name), safe(now))
    .replace(`>${wrong}<`, `>${total}<`)
    .replace(bold[0], `<w:b/>${bold[0]}`);
  const right = (text) => {
    fs.writeFileSync(path.join(folder, 'offer.docx'), pack({ 'word/document.xml': text }));
    return judge.word({ folder, want }).right;
  };
  assert.strictEqual(right(done), true);
  // Word may split a text into pieces and write "bold" in another way.
  assert.strictEqual(right(done.replace('This offer', 'This </w:t></w:r><w:r><w:t>offer')), true);
  assert.strictEqual(right(done.replaceAll('<w:b/>', '<w:b w:val="1"/>')), true);
  assert.strictEqual(right(done.replaceAll('<w:b/>', '<w:b w:val="0"/>')), false);
  assert.strictEqual(right(done.replace(safe(now), safe(name))), false, 'one old name is left');
  assert.strictEqual(right(done.replace(`>${total}<`, `>${wrong}<`)), false, 'the total');
  assert.strictEqual(
    right(done.replace('within 30 days', 'within 31 days')),
    false,
    'something else was changed',
  );
  assert.strictEqual(right(done.replace(/<w:p>.*?<\/w:p>/s, '')), false, 'a paragraph is gone');
  assert.strictEqual(paragraphsOf(want.first).length, 22);
});

test('the photo and film judges, by what the helper measures', () => {
  const photo = (...look) => judge.photo({ look }).right;
  assert.strictEqual(photo(800, 600, 25, 1731), true);
  assert.strictEqual(photo(800, 600, 1731, 25), false, 'on its head');
  assert.strictEqual(photo(1200, 1600, 1328, 1327), false, 'nothing done');
  assert.strictEqual(photo(800, 1067, 1328, 1327), false, 'only made smaller');
  assert.strictEqual(photo(1600, 1200, 20, 1731), false, 'only turned');
  const video = (cut, ...look) => judge.video({ cut, look: look.length ? look : undefined }).right;
  assert.strictEqual(video(3, 8.99, 3), true);
  assert.strictEqual(video(4, 7.97, 4), true);
  assert.strictEqual(video(4, 8, 0), false, 'cut at the wrong end');
  assert.strictEqual(video(4, 12, 0), false, 'not cut');
  assert.strictEqual(video(4), false, 'no film');
  assert.strictEqual(video(4, 0), false, 'a film that cannot be read');
});

test('the pages of the desk never tell what is right', async () => {
  const t = await prepared('d1');
  try {
    for (const page of ['mail', 'calendar', 'blank', 'style.css'])
      assert.strictEqual((await fetch(t.url + page)).status, 200);
    assert.strictEqual(t.server.opened('mail'), true);
    const state = await (await fetch(`${t.url}api/state`, { method: 'POST' })).json();
    assert.deepStrictEqual(Object.keys(state), ['people', 'events', 'busy', 'mails']);
    for (const no of ['api/want', 'api/constructor', 'x'])
      assert.strictEqual((await fetch(t.url + no)).status, 404);
  } finally {
    t.server.close();
  }
});

test('the long prompt names every job once, in order', async () => {
  const t = await prepared('d1-long');
  t.server.close();
  const lines = longPrompt(t, Object.keys(JOBS)).split('\n');
  assert.strictEqual(lines.length, 10);
  assert.match(
    lines[0],
    /^Do all of these jobs, one after the other, without a break\. .* are in the folder /,
  );
  lines.slice(1).forEach((l, i) => assert.ok(l.startsWith(`${i + 1}. `)));
});
