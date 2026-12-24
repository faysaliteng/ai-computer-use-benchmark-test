'use strict';
// What has to hold for every file in this repository.
require('./no-screen.js');
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { isBuiltin } = require('node:module');
const { readProgram } = require('../lib/program.js');

const ROOT = path.join(__dirname, '..');
const NOT_OURS = new Set(['.git', 'node_modules', 'build', '.DS_Store', 'handoff.md']);

const files = (function list(folder) {
  return fs.readdirSync(path.join(ROOT, folder), { withFileTypes: true }).flatMap((x) => {
    if (NOT_OURS.has(x.name)) return [];
    const name = path.posix.join(folder, x.name);
    return x.isDirectory() ? list(name) : [name];
  });
})('');
const read = (file) => fs.readFileSync(path.join(ROOT, file), 'utf8');

test('no file holds a private path, a mail address or a key', () => {
  const kinds = {
    'a folder of a person': /\/(?:Users|home)\/[\w.-]+|[A-Z]:\\+Users\\+[\w.-]+/,
    'a temporary folder of somebody': /\/private\/tmp\/(?!cua-)[\w-]+|\/var\/folders\/\w|scratch\x70ad/i,
    'a mail address': /[\w.+-]+@(?!example\.com\b)[\w-]+(?:\.[a-z]{2,})+/i,
    'a key': /\b(?:sk|pk|ghp|gho|xox[bp])[-_][A-Za-z0-9_-]{16,}|\bAKIA[0-9A-Z]{12,}|BEGIN [A-Z ]*PRIVATE KEY/,
  };
  // The page "form" asks for made-up addresses, a first name at a word, and the old draws hold some of them.
  const dice = read('pages/dice.js');
  const madeUp = (address, name, word) =>
    new RegExp(`\\b${name}\\b`, 'i').test(dice) && new RegExp(`\\b${word}\\b`).test(dice) ? '' : address;
  for (const file of files) {
    const text = read(file).replace(/\b([a-z]+)@([a-z]+)\.org\b/g, madeUp);
    for (const [what, pattern] of Object.entries(kinds))
      assert.strictEqual((pattern.exec(text) || [''])[0], '', `${file} holds ${what}`);
  }
});

test('there are no binaries, and nothing has to be installed', () => {
  for (const file of files) assert.ok(!read(file).includes('\0'), `${file} is not text`);
  const { dependencies, devDependencies, scripts } = JSON.parse(read('package.json'));
  assert.deepStrictEqual([dependencies, devDependencies], [undefined, undefined]);
  // OpenSky's own Electron runs this one; it is not part of the test.
  for (const file of files.filter((f) => f.endsWith('.js') && f !== 'agents/opensky-start.js'))
    for (const [, name] of read(file).matchAll(/\brequire\('([^']+)'\)/g))
      assert.ok(name.startsWith('.') || isBuiltin(name), `${file} needs ${name}`);

  // node --test without names would also run what is not meant for everybody.
  const named = scripts.test.split(' ').filter((x) => x.endsWith('.test.js'));
  const all = files.filter((f) => f.endsWith('.test.js') && f !== 'test/mac-helper.test.js');
  assert.deepStrictEqual(named.sort(), all.sort());
});

test('every test file locks the screen before anything else', () => {
  for (const file of files.filter((f) => f.endsWith('.test.js') && f !== 'test/mac-helper.test.js'))
    assert.match(read(file).split('\n').find((l) => l.includes('require(')), /no-screen\.js/, file); // prettier-ignore
});

test('no task has to do with logins, payments or CAPTCHAs', () => {
  const tasks = files.filter((f) => /^(?:pages|desk\/web|windows)\//.test(f) && !f.endsWith('.md'));
  const word = /captcha|password|credit card|log ?in\b|payment|bank account/i;
  assert.ok(tasks.length > 10);
  for (const file of tasks) assert.strictEqual((word.exec(read(file)) || [''])[0], '', file);
});

test('the links between the texts lead somewhere', () => {
  const anchor = (title) => title.toLowerCase().replace(/[^\w\s-]/g, '').trim().replace(/\s/g, '-'); // prettier-ignore
  for (const file of files.filter((f) => f.endsWith('.md')))
    for (const [, link] of read(file).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      const [to, part] = link.split('#');
      const target = to ? path.posix.join(path.posix.dirname(file), to) : file;
      assert.ok(fs.existsSync(path.join(ROOT, target)), `${file}: ${link}`);
      if (!part) continue;
      const titles = [...read(target).matchAll(/^#+ (.+)$/gm)].map((m) => anchor(m[1]));
      assert.ok(titles.includes(part), `${file}: ${link}`);
    }
});

test('the example files can be used, and hold only names of variables', () => {
  const examples = files.filter((f) => /^agents\/.*\.json$/.test(f));
  assert.strictEqual(examples.length, 6);
  const before = { ...process.env };
  try {
    for (const file of examples) {
      const { needs, command, env = {} } = JSON.parse(read(file));
      for (const name of needs) process.env[name] = 'x';
      const program = readProgram({ 'agent-file': path.join(ROOT, file) });
      assert.ok(program.command.length > 1, file);
      const text = JSON.stringify([command, env]);
      for (const [, name] of text.matchAll(/\{env:(\w+)\}/g))
        assert.ok(needs.includes(name), `${file}: ${name}`);
      for (const [, name] of text.matchAll(/\{here\}\/([\w.-]+)/g))
        assert.ok(files.includes(`agents/${name}`), `${file}: ${name}`);
    }
  } finally {
    for (const name of Object.keys(process.env)) if (!(name in before)) delete process.env[name];
  }
});

test('the README names every page, office part and desk job', () => {
  const table = read('README.md');
  const pages = files.filter((f) => /^pages\/tasks-/.test(f)).flatMap((f) =>
    [...read(f).matchAll(/^task\((\d), '([^']+)', (\d+)/gm)].map(([, ...x]) => x)); // prettier-ignore
  assert.strictEqual(pages.length, 30);
  for (const [level, name, seconds] of pages)
    assert.match(
      table,
      new RegExp(`^\\| pages \\| ${level} \\| ${name}(?: \\*)? \\| .+ \\| ${seconds} s \\|$`, 'm'),
    );
  for (const name of Object.keys(require('../desk/run.js').JOBS))
    assert.match(table, new RegExp(`^\\| desk \\| \\| ${name} \\| .+ \\| \\d+ s \\|$`, 'm'));
  assert.strictEqual([...table.matchAll(/^\| office \| \|/gm)].length, 8);
});

test('the Windows test refuses a PC that is not meant for it', () => {
  const env = { ...process.env, GITHUB_ACTIONS: '' };
  const args = [path.join(ROOT, 'windows', 'run.js'), 'dry'];
  const { status, stderr } = spawnSync(process.execPath, args, { env, encoding: 'utf8' });
  assert.strictEqual(status, 2);
  assert.match(stderr, process.platform === 'win32' ? /changes the PC/ : /on Windows only/);
});
