'use strict';
// What the test itself does on the screen: opens its page, sees which app is in front, covers what is private.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFile, execFileSync } = require('node:child_process');

const MAC = process.platform === 'darwin';
const MAC_FOLDER = path.join(__dirname, '..', 'mac');
const BUILD = path.join(__dirname, '..', 'build');

/** Runs a small system tool and gives back what it says; '' when it fails. */
function tool(command, args, options = {}) {
  try {
    return execFileSync(command, args, {
      timeout: 15000,
      stdio: ['ignore', 'pipe', 'ignore'],
      ...options,
    }).toString();
  } catch (_) {
    return '';
  }
}

function openPage(url, browser = '') {
  if (process.platform === 'win32') execFile('rundll32.exe', ['url.dll,FileProtocolHandler', url], () => {});
  else if (MAC) execFile('/usr/bin/open', browser ? ['-a', browser, url] : [url], () => {});
  else execFile(browser || 'xdg-open', [url], () => {});
}

/** Reads what lsappinfo says about an app. Its format changed with macOS 27, so both are understood. */
function appOf(text) {
  const name = /"LSDisplayName"\s*=\s*"([^"]*)"/.exec(text) || /^\s*"([^"]+)"\s*ASN/.exec(text);
  const id = /(?:bundleID|"CFBundleIdentifier")\s*=\s*"([^"]*)"/.exec(text);
  const pid = /"?pid"?\s*=\s*(\d+)/.exec(text);
  return { name: name ? name[1] : '', id: id ? id[1] : '', pid: pid ? +pid[1] : 0 };
}

/** The app in front: `{ name, id }`. Only macOS tells it without extra tools; elsewhere null. */
function frontApp() {
  if (!MAC) return null;
  const app = tool('/usr/bin/lsappinfo', ['front']).trim();
  const info = app && appOf(tool('/usr/bin/lsappinfo', ['info', '-only', 'name,bundleid', app]));
  return info && info.name ? info : null;
}

/** The process of an app, by its bundle id; 0 when it does not run. */
const pidOf = (id) => appOf(tool('/usr/bin/lsappinfo', ['info', '-only', 'pid', id])).pid;

const bringBack = (app) => tool('/usr/bin/open', app.id ? ['-b', app.id] : ['-a', app.name]);

/** Builds one of the small Swift helpers in mac/ when it is not built yet, or older than its source. */
function helper(name) {
  const source = path.join(MAC_FOLDER, `${name}.swift`);
  const built = path.join(BUILD, name);
  if (fs.existsSync(built) && fs.statSync(built).mtimeMs > fs.statSync(source).mtimeMs) return built;
  fs.mkdirSync(BUILD, { recursive: true });
  try {
    execFileSync('/usr/bin/xcrun', ['swiftc', '-O', '-o', built, source], {
      stdio: ['ignore', 'ignore', 'pipe'],
    });
  } catch (e) {
    const why = String(e.stderr || e.message)
      .split('\n')
      .slice(0, 5)
      .join('\n');
    throw new Error(
      `${name}.swift could not be built. It needs Apple's command line tools (xcode-select --install).\n${why}`,
    );
  }
  return built;
}

let sheet = null;
/**
 * A plain grey sheet over the whole screen, behind the test window: a program that looks at the screen then
 * sees no other window of yours. It goes away with the test. macOS only.
 */
function cover() {
  return new Promise((ok) => {
    const up = () => setTimeout(ok, 300);
    if (sheet) {
      sheet.stdout.once('data', up);
      sheet.stdin.write('\n'); // brings it to the front again
      return;
    }
    sheet = spawn(helper('cover'), { stdio: ['pipe', 'pipe', 'ignore'] });
    sheet.on('exit', () => (sheet = null));
    sheet.stdin.on('error', () => {});
    sheet.stdout.once('data', up);
  });
}
function uncover() {
  if (sheet) sheet.stdin.end();
  sheet = null;
}

/** What a result has to say about the computer. No name of the computer or its owner. */
function computer(browser = '') {
  const system = MAC
    ? `macOS ${tool('/usr/bin/sw_vers', ['-productVersion']).trim()}`
    : `${{ win32: 'Windows', linux: 'Linux' }[process.platform] || process.platform} ${os.release()}`;
  return { system, chip: (os.cpus()[0] || { model: os.arch() }).model.trim(), browser };
}

module.exports = { MAC, tool, openPage, appOf, frontApp, pidOf, bringBack, helper, cover, uncover, computer };
