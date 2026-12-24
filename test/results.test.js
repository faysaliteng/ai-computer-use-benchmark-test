'use strict';
require('./no-screen.js');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { make, check, FORMAT } = require('../lib/result.js');
const { load, overview, byJob, fill } = require('../lib/table.js');

const ROOT = path.join(__dirname, '..');
const ABOUT = {
  ...{ name: 'Test program', version: '1.0', model: 'Some model', effort: 'low', service: 'its maker' },
  run: '2/3',
};
const good = () =>
  make({
    test: 'pages',
    draw: { seed: 'abc', pages: 30, count: 2, level: 'mix' },
    about: ABOUT,
    computer: { system: 'macOS 27', chip: 'Apple M4', browser: 'Safari' },
    result: { right: 1, of: 2, seconds: 12.5, wrong: 1, starts: 1 },
    list: [
      { name: 'button', level: 1, right: true, seconds: 2.5, wrong: 0 },
      { name: 'pairs', level: 4, right: false, seconds: 10, wrong: 1 },
    ],
  });

test('a result has everything that is needed to compare it', () => {
  const r = good();
  assert.deepStrictEqual(check(r), []);
  assert.strictEqual(r.format, FORMAT);
  assert.deepStrictEqual(r.run, { number: 2, of: 3 });
  assert.deepStrictEqual(check(JSON.parse(JSON.stringify(r))), []);
});

test('check names what is missing', () => {
  const without = (change) => {
    const r = good();
    change(r);
    return check(r).join(' ');
  };
  assert.match(
    without((r) => (r.draw.seed = '')),
    /draw\.seed/,
  );
  assert.match(
    without((r) => (r.program.version = '')),
    /--version/,
  );
  assert.match(
    without((r) => (r.ai.model = '')),
    /--model/,
  );
  assert.match(
    without((r) => (r.ai.effort = ' ')),
    /--effort/,
  );
  assert.match(
    without((r) => (r.ai.service = '')),
    /--service/,
  );
  assert.match(
    without((r) => (r.computer.browser = '')),
    /--browser/,
  );
  assert.match(
    without((r) => (r.run = { number: 4, of: 3 })),
    /--run/,
  );
  assert.match(
    without((r) => (r.list = [])),
    /list is missing/,
  );
  assert.match(
    without((r) => (r.result.right = 2)),
    /the list has 1/,
  );
  assert.match(
    without((r) => (r.test = 'other')),
    /test has to be/,
  );
  assert.deepStrictEqual(check(null), ['This is not a result.']);
});

test('check finds what is private, and lets the made-up people pass', () => {
  const note = (text) => check({ ...good(), note: text }).join(' ');
  const secrets = [
    ['', 'Users', 'somebody', 'x'].join('/'),
    ['', 'home', 'somebody'].join('/'),
    ['C:', 'Users', 'somebody'].join('\\'),
    ['somebody', 'mail.test'].join('@').replace('.test', '.net'),
    ['sk', 'abcdefgh1234'].join('-'),
  ];
  for (const text of secrets) assert.match(note(`found ${text} there`), /private/, text);
  assert.strictEqual(note('sent to ana.reed@example.com'), '');
});

test('every published result is complete', () => {
  const files = fs.readdirSync(path.join(ROOT, 'results')).filter((f) => f.endsWith('.json'));
  assert.ok(files.length > 0);
  for (const file of files) {
    const r = JSON.parse(fs.readFileSync(path.join(ROOT, 'results', file), 'utf8'));
    assert.deepStrictEqual(check(r), [], file);
    const ran = r.list.filter((x) => !x.skipped);
    const sum = ran.reduce((n, x) => n + x.seconds, 0);
    assert.ok(Math.abs(sum - r.result.seconds) < 0.06, `${file}: the seconds do not add up`);
    if (r.test !== 'pages') assert.strictEqual(ran.length, r.result.of, file);
  }
});

test('the tables: best first, no column without numbers, no run in which nothing counts', () => {
  const r = good();
  const better = {
    ...good(),
    result: { right: 2, of: 2, seconds: 20 },
    program: { name: 'B', version: '2' },
  };
  const nothing = {
    ...good(),
    result: { right: 0, of: 0, seconds: 0 },
    program: { name: 'C', version: '3' },
  };
  assert.strictEqual(
    overview([better, r, nothing]),
    [
      '| Program | Right | Seconds | Wrong clicks or answers | Starts |',
      '| --- | --- | --- | --- | --- |',
      '| B 2 | 2 of 2 | 20 |  |  |',
      '| Test program 1.0 | 1 of 2 | 12.5 | 1 | 1 |',
    ].join('\n'),
  );
  assert.match(byJob([r]), /\| button \| 2\.5 s \|\n\| pairs \| no \|/);
  const text = 'before <!-- overview: x -->\nold <!-- end --> after';
  assert.match(
    fill(text, { x: [r] }),
    /^before <!-- overview: x -->\n\n\| Program .*\n\n<!-- end --> after$/s,
  );
  assert.throws(() => fill(text, {}), /no results for "x"/);
});

test('the numbers in the READMEs are those of the result files', () => {
  const groups = load(path.join(ROOT, 'results'));
  for (const file of ['README.md', 'results/README.md']) {
    const text = fs.readFileSync(path.join(ROOT, file), 'utf8');
    assert.ok(text.includes('<!-- jobs: '), file);
    assert.strictEqual(fill(text, groups), text, `${file}: run node bench.js table --into ${file}`);
  }
});
