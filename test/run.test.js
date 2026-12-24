'use strict';
const { refused } = require('./no-screen.js');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { parse, split, fill } = require('../lib/options.js');
const { readProgram, start, outFolder } = require('../lib/program.js');
const { race } = require('../lib/race.js');
const screen = require('../lib/screen.js');
const { SAY } = require('../lib/pages.js');
const { browserTest, drawOf } = require('../lib/browser-test.js');
const { check } = require('../lib/result.js');
const { open } = require('./fake-browser.js');
const { play } = require('./solve-pages.js');
const { solveOffice } = require('./solve-office.js');

const PAGES = path.join(__dirname, '..', 'pages');
/** A program under test that is only a line of JavaScript. {task} comes last, as its argument. */
const node = (code, more = {}) => ({
  command: [process.execPath, '-e', code, '{task}'],
  here: PAGES,
  ...more,
});

test('a command is split without a shell', () => {
  const cases = {
    'program run {task}': ['program', 'run', '{task}'],
    '  a   b\tc ': ['a', 'b', 'c'],
    'a "b c" \'d "e"\' ""': ['a', 'b c', 'd "e"', ''],
    'a --say="{task}" b\\ c': ['a', '--say={task}', 'b c'],
    'a "say \\"hi\\"" \\"': ['a', 'say "hi"', '"'],
    'C:\\tools\\ai.exe --in "C:\\my files\\x" {task}': [
      'C:\\tools\\ai.exe',
      '--in',
      'C:\\my files\\x',
      '{task}',
    ],
    "a '$HOME' $(rm) ; | > `x` *": ['a', '$HOME', '$(rm)', ';', '|', '>', '`x`', '*'],
    '': [],
  };
  for (const [line, parts] of Object.entries(cases)) assert.deepStrictEqual(split(line), parts, line);
  assert.throws(() => split('a "b'), /never closed/);
});

test('the words in braces are filled in after the splitting', () => {
  const values = { task: 'say "a b" and {model}', model: 'm1', effort: '' };
  assert.strictEqual(fill('{task}', values), 'say "a b" and {model}');
  assert.strictEqual(fill('--m={model}', values), '--m=m1');
  assert.strictEqual(fill('{"json":{other}}', values), '{"json":{other}}');
  assert.strictEqual(fill('{env:AI_URL}/v1', values, { AI_URL: 'http://x' }), 'http://x/v1');
  assert.throws(() => fill('{env:AI_URL}', values, {}), /AI_URL is not set/);
  assert.throws(() => fill('{effort}', values), /--effort/);
  assert.throws(() => fill('{app}', { app: '' }), /--browser/);
});

test('options: both ways to write a value, and no silent typing mistakes', () => {
  const spec = { seed: 'text', count: 'number', long: 'yes' };
  assert.deepStrictEqual(parse(['pages', '--seed', 'a', '--count=3', '--long'], spec), {
    options: { seed: 'a', count: 3, long: true },
    rest: ['pages'],
  });
  assert.throws(() => parse(['--sead', 'a'], spec), /no option --sead/);
  assert.throws(() => parse(['--count', 'x'], spec), /number/);
  assert.throws(() => parse(['--seed'], spec), /needs a value/);
});

test('a draw is checked before anything starts', () => {
  assert.deepStrictEqual(drawOf('pages', { seed: 'race24a', pages: 26 }).draw, {
    ...{ seed: 'race24a', pages: 26, count: 26, level: 'mix' },
  });
  assert.match(drawOf('pages', { pages: 26 }).query.only, /^button,.*,remember$/);
  assert.match(drawOf('pages', {}).draw.seed, /^[0-9a-f]{10}$/);
  assert.notStrictEqual(drawOf('pages', {}).draw.seed, drawOf('pages', {}).draw.seed);
  assert.deepStrictEqual(drawOf('office', { seed: 'x' }).query, { seed: 'x', jobs: 7 });
  for (const bad of [{ seed: 'a b' }, { pages: 27 }, { level: '6' }, { count: 0 }])
    assert.throws(() => drawOf('pages', bad), undefined, JSON.stringify(bad));
});

test('a program is read from the command line or from a file', () => {
  assert.deepStrictEqual(readProgram({ agent: 'ai "{task}"' }).command, ['ai', '{task}']);
  assert.throws(() => readProgram({ agent: 'ai run' }), /\{task\}/);
  assert.throws(() => readProgram({}), /--by-hand/);
  const file = path.join(outFolder(), 'x.json');
  fs.writeFileSync(file, JSON.stringify({ command: ['ai', '{task}'], needs: ['NO_SUCH_NAME_HERE'] }));
  assert.throws(() => readProgram({ 'agent-file': file }), /NO_SUCH_NAME_HERE/);
});

test('the program gets the sentence as one part, its own folder, and its environment', async () => {
  const out = outFolder();
  const program = node(
    'console.log(process.argv[1] + "|" + process.env.WHERE); fs.writeFileSync("here", "")',
    {
      env: { WHERE: '{here}' },
    },
  );
  const it = start(program, { task: 'a "b" c; d', out });
  while (!it.gone) await new Promise((ok) => setTimeout(ok, 20));
  assert.strictEqual(it.said.trim(), `a "b" c; d|${PAGES}`);
  assert.ok(fs.existsSync(path.join(out, 'here')));
  assert.strictEqual(it.code, 0);
});

test('the same sentence is given again when the program stops early, and every start is counted', async () => {
  const out = outFolder();
  const file = path.join(out, 'starts');
  const code = `require('fs').appendFileSync(${JSON.stringify(file)}, process.argv[1] + '\\n')`;
  const values = { task: 'the sentence', out };
  const r = await race({
    program: node(code),
    values,
    isOver: () => false,
    limit: 60,
    again: 1,
    guard: false,
  });
  assert.strictEqual(fs.readFileSync(file, 'utf8'), 'the sentence\nthe sentence\n');
  assert.deepStrictEqual([r.starts, r.why], [2, 'stopped by itself 2 times']);
});

const FOREVER = 'console.log("pid " + process.pid); setInterval(() => {}, 1000)';
const pidIn = (said) => +/pid (\d+)/.exec(said)[1];
const alive = (pid) => {
  try {
    return process.kill(pid, 0);
  } catch (_) {
    return false;
  }
};

test('the time limit stops the program', async () => {
  const values = { task: 'x', out: outFolder() };
  const r = await race({
    program: node(FOREVER),
    values,
    isOver: () => false,
    limit: 1,
    again: 0,
    guard: false,
  });
  assert.strictEqual(r.why, 'limit of 1 s');
  assert.strictEqual(alive(pidIn(r.said)), false);
});

test('a program that goes to another app twice in a row is stopped and starts again', async (t) => {
  let looks = 0;
  const started = [];
  const back = t.mock.method(screen, 'bringBack', () => {});
  t.mock.method(screen, 'frontApp', () => ({
    name: ++looks > 1 && started.length === 1 ? 'Another app' : 'Browser',
    id: 'no.such.app',
  }));
  const r = await race({
    program: node(FOREVER),
    values: { task: 'x', out: outFolder() },
    isOver: () => started.length === 2,
    ...{ limit: 60, again: 4, guard: true },
    onStart: (it) => started.push(it),
  });
  assert.deepStrictEqual([r.starts, r.left, r.leftTo, r.why], [2, 1, ['Another app'], 'all done']);
  for (const it of started) assert.strictEqual(it.gone, true);
  assert.strictEqual(back.mock.callCount(), 1);
  assert.strictEqual(back.mock.calls[0].arguments[0].name, 'Browser');
});

test('a program that is not there ends the test at once', async () => {
  const program = { command: ['no-such-program-here', '{task}'], here: PAGES };
  const values = { task: 'x', out: outFolder() };
  const r = await race({ program, values, isOver: () => false, limit: 60, again: 4, guard: false });
  assert.match(r.failed, /could not be started/);
  assert.strictEqual(r.starts, 1);
});

/** Stands in for the browser: opens what the test wants to open, and plays it. */
function playInstead(t, solve) {
  t.mock.method(screen, 'frontApp', () => null);
  t.mock.method(screen, 'openPage', async (url) => {
    const at = new URL(url);
    const tell = (told) => fetch(`${at.origin}/log`, { method: 'POST', body: JSON.stringify(told) });
    const file = (name) => path.join(PAGES, name);
    assert.strictEqual((await fetch(url)).status, 200);
    await tell([{ t: 0, k: 'front' }]);
    await new Promise((ok) => setTimeout(ok, 1500)); // the program under test needs a moment to start
    if (at.pathname === '/work.html') {
      const p = open(file('work.html'), Object.fromEntries(at.searchParams));
      solve(p, 0);
      return tell(p.told);
    }
    const first = open(file('start.html'), Object.fromEntries(at.searchParams));
    first.click(first.ids.start);
    first.advance(1000);
    for (let next = first.left; next;) {
      const p = open(file('draw.html'), Object.fromEntries(new URL(next, at).searchParams));
      p.advance(150);
      if (!p.told.some((x) => x.k === 'all')) solve(p, p.value('now.n'));
      await tell(p.told);
      next = p.left;
    }
  });
}
const command = `"${process.execPath}" -e "${FOREVER.replaceAll('"', '\\"')}" {task}`;
const about = { name: 'x', version: '1', model: 'none', effort: 'not set', service: 'none', browser: '' };

test('a whole run over the pages, from the first page to the result', async (t) => {
  playInstead(t, (p, n) => play(p, n !== 2)); // the third page goes wrong
  const lines = [];
  const { result, all } = await browserTest(
    'pages',
    { agent: command, seed: 'whole', count: 5, ...about },
    (x) => lines.push(x),
  );
  assert.strictEqual(all, false);
  assert.deepStrictEqual([result.result.right, result.result.of, result.result.seen], [4, 5, 5]);
  assert.deepStrictEqual(result.list.map((x) => x.right), [true, true, false, true, true]); // prettier-ignore
  assert.deepStrictEqual([result.result.starts, result.result.why], [1, 'all done']);
  assert.deepStrictEqual(result.draw, { seed: 'whole', pages: 30, count: 5, level: 'mix' });
  result.computer.browser = 'a browser';
  assert.deepStrictEqual(check(result), []);
  assert.match(lines.join('\n'), /4 of 5 right/);
});

test('a whole run over the office, by hand', async (t) => {
  playInstead(t, (p) => solveOffice(p));
  const lines = [];
  const { result, all } = await browserTest('office', { 'by-hand': true, seed: 'whole' }, (x) =>
    lines.push(x),
  );
  assert.strictEqual(all, true);
  assert.deepStrictEqual([result.result.right, result.result.of, result.program.name], [7, 7, 'by hand']);
  assert.ok(lines.join('\n').includes(SAY.office));
});

test('no test can reach the screen, even when a stand-in is forgotten', async () => {
  const before = refused.length;
  assert.throws(() => screen.openPage('http://127.0.0.1:9/'), /A test wanted to run/);
  await assert.rejects(screen.cover(), /A test wanted to run/);
  screen.bringBack({ name: 'Finder', id: 'com.apple.finder' });
  assert.strictEqual(refused.length, before + 3);
});

test('what macOS says about an app is understood, before and since macOS 27', () => {
  const now =
    '"Safari" ASN:0x0-0x1: (in front) \n    bundleID="com.apple.Safari"\n    pid = 12 !cgsConnection';
  const before = '"LSDisplayName"="Safari"\n"CFBundleIdentifier"="com.apple.Safari"\n"pid"=12\n';
  for (const text of [now, before])
    assert.deepStrictEqual(screen.appOf(text), { name: 'Safari', id: 'com.apple.Safari', pid: 12 });
  assert.deepStrictEqual(screen.appOf(''), { name: '', id: '', pid: 0 });
});

test('the computer is described without its name or its owner', () => {
  const text = JSON.stringify(screen.computer('Safari'));
  assert.ok(!text.includes(os.hostname()) && !text.includes(os.userInfo().username), text);
});
