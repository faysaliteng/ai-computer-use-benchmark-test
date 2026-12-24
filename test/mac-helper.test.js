'use strict';
// Not part of `npm test`: builds the Swift helper of the desk test and checks how it measures a photo and a film.
// It opens no window. Needs a Mac with the Xcode command line tools: npm run test:mac-helper
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { helper } = require('../lib/screen.js');
const { judge } = require('../desk/judge.js');

const options = { skip: process.platform !== 'darwin' && 'only on a Mac' };
const run = (command, ...args) =>
  execFileSync(command, args, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
const numbers = (text) => text.trim().split(/\s+/).map(Number);

test('the photo: only upright and 800 pixels wide is right', options, () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'cua-test-'));
  const look = helper('look');
  const file = path.join(folder, 'house.jpg');
  const right = () => judge.photo({ look: numbers(run(look, 'upright', file)) });
  run(look, 'photo', file);
  assert.strictEqual(right().right, false, 'as it was');
  run('/usr/bin/sips', '-r', '90', file);
  assert.strictEqual(right().right, false, 'upright, but too large');
  run('/usr/bin/sips', '--resampleWidth', '800', file);
  assert.deepStrictEqual(right(), { right: true, got: '800 x 600, upright' });
  run('/usr/bin/sips', '-r', '180', file);
  assert.strictEqual(right().right, false, 'standing on its head');
  fs.rmSync(folder, { recursive: true });
});

test('the film: length and beginning are measured', options, () => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'cua-test-'));
  const look = helper('look');
  const film = path.join(folder, 'lake.mov');
  run(look, 'film', film, '12');
  const [length, begins] = numbers(run(look, 'cut', film));
  assert.ok(Math.abs(length - 12) < 0.2 && begins < 0.2, `${length} ${begins}`);
  const short = path.join(folder, 'short.mov');
  run(
    '/usr/bin/avconvert',
    '--source',
    film,
    '--preset',
    'PresetHighestQuality',
    '--output',
    short,
    '--start',
    '4',
  );
  const measured = numbers(run(look, 'cut', short));
  assert.strictEqual(judge.video({ look: measured, cut: 4 }).right, true, measured.join(' '));
  assert.strictEqual(judge.video({ look: measured, cut: 2 }).right, false);
  fs.rmSync(folder, { recursive: true });
});
