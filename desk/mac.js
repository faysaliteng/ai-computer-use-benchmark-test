'use strict';
// Opens and closes apps for the desk test. The rule: only what the test opened is closed again, and nothing of
// yours is touched. An app that may hold your work (Word, VS Code, QuickTime Player) must not run beforehand.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { tool, frontApp, pidOf } = require('../lib/screen.js');
const { sleep } = require('../lib/program.js');

const APPS = {
  safari: { name: 'Safari', id: 'com.apple.Safari' },
  word: { name: 'Microsoft Word', id: 'com.microsoft.Word', wait: 5000 },
  code: { name: 'Visual Studio Code', id: 'com.microsoft.VSCode', process: 'Code', wait: 2500 },
  preview: { name: 'Preview', id: 'com.apple.Preview', wait: 2500 },
  quicktime: { name: 'QuickTime Player', id: 'com.apple.QuickTimePlayerX', wait: 2500 },
};
const MAY_HOLD_WORK = ['word', 'code', 'quicktime'];

/** A program under test has no business in these. One second in front, and the job is over. */
const PRIVATE = new Set(
  `
    com.apple.mail com.apple.MobileSMS com.apple.Photos
    com.apple.Notes com.apple.AddressBook com.apple.iCal
    com.apple.reminders com.apple.FaceTime com.apple.Passwords
    com.apple.Terminal com.apple.systempreferences com.apple.keychainaccess
    net.whatsapp.WhatsApp ru.keepcoder.Telegram com.tinyspeck.slackmacgap
    com.microsoft.Outlook com.microsoft.teams2 com.google.Chrome
    com.brave.Browser org.mozilla.firefox com.microsoft.edgemac
    company.thebrowser.Browser
  `
    .trim()
    .split(/\s+/),
);

/** Runs AppleScript lines. What comes from outside is handed over as arguments, never written into the script. */
const script = (lines, ...args) =>
  tool('/usr/bin/osascript', [
    ...['on run argv', 'with timeout of 8 seconds', ...lines, 'end timeout', 'end run'].flatMap((l) => [
      '-e',
      l,
    ]),
    ...args,
  ]).trim();

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (_) {
    return false;
  }
};
async function until(test, seconds) {
  for (const end = Date.now() + seconds * 1000; Date.now() < end; await sleep(200)) if (test()) return true;
  return test();
}

/** Where an app is installed, or ''. It is not started by asking. */
const installed = (app) =>
  tool('/usr/bin/osascript', [
    ...['-l', 'JavaScript', '-e'],
    'ObjC.import("AppKit"); function run([id]) { const u = ' +
      '$.NSWorkspace.sharedWorkspace.URLForApplicationWithBundleIdentifier(id); return u.isNil() ? "" : u.path.js }',
    app.id,
  ]).trim();

/** Without this right neither the test nor a program under test can use a window. */
const mayUseWindows = () =>
  script(['tell application "System Events" to return UI elements enabled']) === 'true';

/** Waits until nobody has used mouse or keyboard for some seconds. */
const handsOff = (seconds = 4) =>
  until(() => {
    const idle = /HIDIdleTime"\s*=\s*(\d+)/.exec(tool('/usr/sbin/ioreg', ['-c', 'IOHIDSystem', '-d', '4']));
    return !idle || idle[1] / 1e9 >= seconds;
  }, 600);

/** Opens a file in an app and brings its window to the same place and size for every program. */
async function openIn(key, args) {
  const app = APPS[key];
  if (MAY_HOLD_WORK.includes(key) && pidOf(app.id))
    throw new Error(`${app.name} is already open. It may hold your work.`);
  tool('/usr/bin/open', ['-a', app.name, ...args]);
  const isFront = () => (frontApp() || {}).id === app.id;
  if (!(await until(isFront, 20))) throw new Error(`${app.name} did not come to the front.`);
  await sleep(app.wait);
  script(
    [
      'tell application "System Events" to tell process (item 1 of argv)',
      'set position of window 1 to {0, 30}',
      'set size of window 1 to {1280, 740}',
      'end tell',
    ],
    app.process || app.name,
  );
  await sleep(600);
}

/** VS Code with a profile of its own: your settings, extensions and folders stay out of it. */
async function openCode(folder, own) {
  const settings = {
    'workbench.startupEditor': 'none',
    'security.workspace.trust.enabled': false,
    'telemetry.telemetryLevel': 'off',
    'update.mode': 'none',
    'extensions.autoUpdate': false,
    'chat.disableAIFeatures': true,
    'workbench.enableExperiments': false,
    'window.restoreWindows': 'none',
    'git.enabled': false,
    'files.autoSave': 'off',
  };
  fs.mkdirSync(path.join(own, 'user', 'User'), { recursive: true });
  fs.writeFileSync(path.join(own, 'user', 'User', 'settings.json'), JSON.stringify(settings));
  const flags = ['--skip-welcome', '--skip-release-notes', '--disable-updates'];
  const profile = [
    '--user-data-dir',
    path.join(own, 'user'),
    '--extensions-dir',
    path.join(own, 'extensions'),
  ];
  await openIn('code', ['-n', '--args', ...profile, ...flags, folder]);
  const title = () =>
    script(['tell application "System Events" to return name of window 1 of process "Code"']);
  if (!(await until(() => title().includes(path.basename(folder)), 8)))
    throw new Error('VS Code does not show the folder.');
}

/** A page of the test in a Safari window of a fixed size. */
async function openSafari(url, isOpened) {
  tool('/usr/bin/open', ['-a', 'Safari', url]);
  await until(() => isOpened() && (frontApp() || {}).id === APPS.safari.id, 10);
  if (!isOpened() || (frontApp() || {}).id !== APPS.safari.id)
    throw new Error('Safari did not come to the front.');
  script(['tell application "Safari" to set bounds of window 1 to {40, 50, 1240, 760}']);
  await sleep(700);
}
const closeTabs = (address) =>
  script(
    [
      'if application "Safari" is not running then return',
      'tell application "Safari"',
      'repeat with w in windows',
      'repeat with i from (count of tabs of w) to 1 by -1',
      'if URL of tab i of w starts with (item 1 of argv) then close tab i of w',
      'end repeat',
      'end repeat',
      'end tell',
    ],
    address,
  );

/** Asks first, then ends it. Only for a process that this test, or the program under test, has started. */
async function quit(app, pid) {
  const how = app === APPS.safari ? '' : ' saving no';
  if (app !== APPS.code) script([`tell application "${app.name}" to quit${how}`]);
  await until(() => !alive(pid), 5);
  for (const signal of ['SIGTERM', 'SIGKILL']) {
    if (!alive(pid)) return;
    process.kill(pid, signal);
    await until(() => !alive(pid), 4);
  }
}

/**
 * Closes what was opened, also when the program under test opened it. An app that ran before the test
 * (`before`) stays open; only the files of the test are closed in it. `root` is the folder of the test.
 */
async function closeAll(root, before) {
  const mark = path.basename(root); // a name that no other file or window has
  for (const [key, app] of Object.entries(APPS)) {
    const pid = pidOf(app.id);
    if (!pid || key === 'safari') continue;
    if (!before.has(app.id)) await quit(app, pid);
    else if (key === 'preview') {
      const ours = 'every document whose path contains (item 1 of argv)';
      script([`tell application "Preview" to close (${ours}) saving no`], mark);
    }
  }
  script(
    [
      'tell application "Finder"',
      'repeat with w in (get every Finder window)',
      'try',
      'set p to POSIX path of (target of w as alias)',
      'if p contains (item 1 of argv) or p starts with "/Volumes/Tiny Timer" then close w',
      'end try',
      'end repeat',
      'end tell',
    ],
    mark,
  );
  // Only our own disk image: another one may have the same name.
  for (const image of tool('/usr/bin/hdiutil', ['info']).split(/^=+$/m)) {
    const volume = image.includes(mark) && /^\/dev\/\S+.*?(\/Volumes\/.+)$/m.exec(image);
    if (volume) tool('/usr/bin/hdiutil', ['detach', volume[1], '-force']);
  }
}
/** Safari ends with the test when it did not run before. */
async function quitSafari(before) {
  const pid = pidOf(APPS.safari.id);
  if (pid && !before.has(APPS.safari.id)) await quit(APPS.safari, pid);
}
const running = () => new Set(Object.values(APPS).map((a) => a.id).filter(pidOf)); // prettier-ignore

/** Makes the disk image with the small app and a link to the `Applications` folder of this run. */
function makeImage(folder, applications) {
  const stage = path.join(folder, 'stage');
  fs.mkdirSync(stage);
  const source = path.join(__dirname, '..', 'mac', 'timer.applescript');
  tool('/usr/bin/osacompile', ['-o', path.join(stage, 'Tiny Timer.app'), source]);
  fs.symlinkSync(applications, path.join(stage, 'Applications'));
  const image = path.join(folder, 'TinyTimer.dmg');
  const what = ['-volname', 'Tiny Timer', '-srcfolder', stage, '-format', 'UDZO', image];
  tool('/usr/bin/hdiutil', ['create', ...what], { timeout: 60000 });
  fs.rmSync(stage, { recursive: true });
  if (!fs.existsSync(image)) throw new Error('The disk image could not be made.');
  return image;
}
const VOLUME = '/Volumes/Tiny Timer';
async function openImage(image) {
  tool('/usr/bin/hdiutil', ['attach', '-readonly', '-noautoopen', image]);
  tool('/usr/bin/open', [VOLUME]);
  if (!(await until(() => (frontApp() || {}).id === 'com.apple.finder', 5)))
    throw new Error('The Finder is not in front.');
  await sleep(1500);
}

/** QuickTime Player may save into the folder it used last. A film of yours with this name is never touched. */
const ELSEWHERE = ['Movies', 'Desktop', 'Documents', 'Downloads'].map((d) =>
  path.join(os.homedir(), d, 'short.mov'),
);
const strayFilm = () => ELSEWHERE.find((f) => fs.existsSync(f));

module.exports = {
  ...{ APPS, MAY_HOLD_WORK, PRIVATE, VOLUME, installed, mayUseWindows, handsOff, running, frontApp },
  ...{ openIn, openCode, openSafari, openImage, closeTabs, closeAll, quitSafari, makeImage, strayFilm },
};
