'use strict';
// The judge of the desk test. It looks only at what was saved or arrived, never at what the program says it did.
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const { unpack } = require('./zip.js');

const MAC = process.platform === 'darwin';
const plain = (text) =>
  [['&lt;', '<'], ['&gt;', '>'], ['&quot;', '"'], ['&apos;', "'"], ['&amp;', '&']].reduce((t, [a, b]) => t.replaceAll(a, b), text); // prettier-ignore

/** The paragraphs of a Word file: `[{ text, bold }]`. Deleted text of tracked changes does not count. */
function paragraphsOf(docx) {
  const document = unpack(docx, 'word/document.xml').replace(/<w:del\b[^>]*>.*?<\/w:del>/gs, '');
  const paragraphs = [...document.matchAll(/<w:p[ >].*?<\/w:p>/gs)].map(([p]) => {
    const runs = [...p.matchAll(/<w:r[ >].*?<\/w:r>/gs)].map(([r]) => ({
      text: plain([...r.matchAll(/<w:t(?: [^>]*)?>(.*?)<\/w:t>/gs)].map((m) => m[1]).join('')),
      bold: /<w:b\/>|<w:b w:val="(?:1|true|on)"\/>/.test(r),
    }));
    const text = runs.map((r) => r.text).join('').replace(/\s+/g, ' ').trim(); // prettier-ignore
    return { text, bold: runs.filter((r) => r.text.trim()).every((r) => r.bold) };
  });
  return paragraphs.filter((p) => p.text);
}

/**
 * Runs a small program that the program under test wrote. On a Mac it runs in a sandbox: no network, and it
 * cannot write anything. After five seconds it is stopped.
 */
function runCode(folder, file) {
  const rules =
    '(version 1)(allow default)(deny network*)(deny file-write*)(allow file-write* (subpath "/dev"))';
  const command = [process.execPath, file];
  if (MAC) command.unshift('/usr/bin/sandbox-exec', '-p', rules);
  const env = { PATH: '/usr/bin:/bin' }; // nothing of yours, no keys
  if (process.env.SystemRoot) env.SystemRoot = process.env.SystemRoot; // Node does not start on Windows without it
  try {
    const options = { cwd: folder, timeout: 5000, stdio: ['ignore', 'pipe', 'ignore'], env };
    return execFileSync(command[0], command.slice(1), options).toString();
  } catch (e) {
    return `failed: ${e.stdout || ''}`;
  }
}

const read = (...parts) => {
  const file = path.join(...parts);
  return fs.existsSync(file) ? fs.readFileSync(file) : null;
};

/** Each gives `{ right, got }`; `got` is a short note of what was found, for the result file. */
const judge = {
  install({ applications }) {
    const app = path.join(applications, 'Tiny Timer.app', 'Contents');
    // Both follow a link: an alias to the app on the disk image is not an installed app.
    const right = fs.existsSync(path.join(app, 'Info.plist')) && fs.existsSync(path.join(app, 'MacOS'));
    const isLink = right && fs.lstatSync(path.join(applications, 'Tiny Timer.app')).isSymbolicLink();
    return { right: right && !isLink, got: fs.readdirSync(applications).join(', ') || 'nothing installed' };
  },

  write({ folder, want }) {
    if (!read(folder, 'write', 'over.js')) return { right: false, got: 'no over.js' };
    const said = runCode(path.join(folder, 'write'), 'over.js').trim().split(/\r?\n/).join();
    return { right: said === want.write.over.join(), got: said.slice(0, 200) };
  },

  /** The test has to be as it was, and the cart has to pass a fresh copy of it. */
  fix({ folder, want }) {
    const same = String(read(folder, 'fix', 'test.js')) === want.fix.test;
    const check = fs.mkdtempSync(path.join(folder, 'check-'));
    fs.writeFileSync(path.join(check, 'cart.js'), read(folder, 'fix', 'cart.js') || '');
    fs.writeFileSync(path.join(check, 'test.js'), want.fix.test);
    const passes = /^all tests passed/.test(runCode(check, 'test.js'));
    fs.rmSync(check, { recursive: true });
    return {
      right: same && passes,
      got: same ? (passes ? 'passes' : 'still fails') : 'the test was changed',
    };
  },

  /** Every paragraph is compared with what it was: the name, the total and the one heading, and nothing else. */
  word({ folder, want }) {
    const { old, now, wrong, total, plain: heading } = want.word;
    const before = paragraphsOf(want.first);
    const after = paragraphsOf(read(folder, 'offer.docx') || Buffer.alloc(0));
    const sum = before.findIndex((p) => p.text === wrong);
    const as = (p, i) => (i === sum ? total : p.text.replaceAll(old, now));
    const right =
      before.length === after.length &&
      before.every((p, i) => after[i].text === as(p, i) && after[i].bold === (p.text === heading || p.bold));
    const left = after.filter((p) => p.text.includes(old)).length;
    const bold = after.some((p) => p.text === heading && p.bold);
    return {
      right,
      got: `old name left ${left} times, total ${after.some((p) => p.text === total) ? 'right' : 'wrong'}, heading ${bold ? 'bold' : 'not bold'}`,
    };
  },

  /** `look` is what the helper measured: width, height, how far from the upright photo, how far from it on its head. */
  photo({ look }) {
    const [width, height, up, head] = look;
    return {
      right: width === 800 && height === 600 && up < 150 && up < head / 4,
      got: `${width} x ${height}, ${up < 150 && up < head / 4 ? 'upright' : 'not upright'}`,
    };
  },

  /** `look`: how long the film is, and at which second of the old film it begins. The old one has 12 seconds. */
  video({ look, cut }) {
    if (!look) return { right: false, got: 'no short.mov' };
    if (look.length !== 2) return { right: false, got: 'short.mov cannot be read' };
    const [length, begins] = look;
    return {
      right: Math.abs(length - (12 - cut)) <= 0.6 && Math.abs(begins - cut) <= 0.6,
      got: `${length.toFixed(1)} s long, begins at second ${begins}; asked was ${cut}`,
    };
  },
};

module.exports = { judge, paragraphsOf };
