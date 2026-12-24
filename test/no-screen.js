'use strict';
// Loaded first by every test file: from here on nothing can open a window, bring an app to the front or run a
// script on this computer. The tests may run while somebody works on it, or while a real benchmark is running.
// What the tests write goes into one temporary folder, which is removed at the end.
const child = require('node:child_process');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const FORBIDDEN =
  /^(?:open|osascript|osacompile|hdiutil|cover|look|xcrun|swiftc|xdg-open|rundll32(?:\.exe)?)$/;

const refused = []; // what was asked for and did not run

for (const name of ['spawn', 'spawnSync', 'execFile', 'execFileSync']) {
  const real = child[name];
  child[name] = (command, ...rest) => {
    if (FORBIDDEN.test(path.basename(String(command)))) {
      refused.push(command);
      throw new Error(`A test wanted to run ${command}.`);
    }
    return real(command, ...rest);
  };
}
for (const name of ['exec', 'execSync', 'fork'])
  child[name] = () => {
    throw new Error(`A test wanted to use ${name}.`);
  };

const temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'cua-tests-'));
for (const name of ['TMPDIR', 'TEMP', 'TMP']) process.env[name] = temporary; // where os.tmpdir() looks
process.on('exit', () => {
  try {
    fs.rmSync(temporary, { recursive: true, force: true });
  } catch (_) {
    // Windows keeps a file that is still open
  }
});

module.exports = { refused };
