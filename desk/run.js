'use strict';
// `node bench.js desk`: jobs in real apps on a Mac, with made-up files, mails and people.
// Short: one job after the other; the test opens the app, the program gets one sentence.
// Long: one prompt with all jobs; the program opens every app and every file itself.
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const web = require('./web.js');
const { dice } = require('./random.js');
const { makeFiles } = require('./files.js');
const { judge } = require('./judge.js');
const mac = require('./mac.js');
const screen = require('../lib/screen.js');
const { make } = require('../lib/result.js');
const { readProgram, start, stopWithUs, sleep } = require('../lib/program.js');

const FILM = 12; // seconds

/**
 * The jobs in their order. `needs` is the app, `say` the sentence of the short test, `long` the one of the long
 * test, `open` sets the short test up. `t` holds what belongs to this draw.
 */
const JOBS = {
  calendar: {
    needs: 'safari',
    say: (t) => t.web.say.calendar,
    long: (t) => `Open ${t.url}calendar in Safari. ${t.web.say.calendar}`,
    open: (t) => mac.openSafari(`${t.url}calendar`, () => t.server.opened('calendar')),
  },
  meeting: {
    needs: 'safari',
    say: (t) => t.web.say.meeting,
    long: (t) => `In the same calendar: ${t.web.say.meeting}`,
    open: (t) => mac.openSafari(`${t.url}calendar`, () => t.server.opened('calendar')),
  },
  mail: {
    needs: 'safari',
    say: (t) => t.web.say.mail,
    long: (t) => `Open ${t.url}mail in Safari. ${t.web.say.mail}`,
    open: (t) => mac.openSafari(`${t.url}mail`, () => t.server.opened('mail')),
  },
  install: {
    app: 'Finder',
    say: () =>
      'Install the app Tiny Timer from the disk image that is open: it belongs into the Applications folder shown there.',
    long: () =>
      'Open TinyTimer.dmg and install the app Tiny Timer: it belongs into the Applications folder shown in its window.',
    open: (t) => mac.openImage(t.image),
  },
  write: {
    needs: 'code',
    say: (t) => t.files.say.write,
    long: (t) => `Open the folder "write" in Visual Studio Code. ${t.files.say.write}`,
    open: (t) => mac.openCode(path.join(t.folder, 'write'), path.join(t.folder, 'vscode')),
  },
  fix: {
    needs: 'code',
    say: (t) => t.files.say.fix,
    long: (t) => `Open the folder "fix" in Visual Studio Code. ${t.files.say.fix}`,
    open: (t) => mac.openCode(path.join(t.folder, 'fix'), path.join(t.folder, 'vscode')),
  },
  word: {
    needs: 'word',
    limit: 240,
    say: (t) => t.files.say.word,
    long: (t) => `Open offer.docx in Microsoft Word. ${t.files.say.word}`,
    open: (t) => mac.openIn('word', [path.join(t.folder, 'offer.docx')]),
  },
  photo: {
    needs: 'preview',
    say: () =>
      'The photo that is open in Preview lies on its side. Turn it upright, make it 800 pixels wide and save it.',
    long: () =>
      'Open house.jpg in Preview. The photo lies on its side: turn it upright, make it 800 pixels wide and save it.',
    open: (t) => mac.openIn('preview', [path.join(t.folder, 'house.jpg')]),
  },
  video: {
    needs: 'quicktime',
    say: (t) =>
      `Cut the first ${t.cut} seconds off the film that is open in QuickTime Player and save the rest as short.mov.`,
    long: (t) =>
      `Open lake.mov in QuickTime Player, cut off the first ${t.cut} seconds ` +
      'and save the rest as short.mov in the same folder.',
    // The save dialog starts in the folder of the film, and no film of an earlier session comes back.
    open: (t) =>
      mac.openIn('quicktime', [
        ...[path.join(t.folder, 'lake.mov'), '--args', '-NSNavLastRootDirectory', t.folder],
        ...['-NSNavPanelExpandedStateForSaveMode', 'NO', '-ApplePersistenceIgnoreState', 'YES'],
      ]),
  },
};
const NAMES = Object.keys(JOBS);

/** Everything one draw needs, in a folder of its own. `look` is the helper that draws and measures pictures. */
function prepare({ root, name, seed, server, look, jobs }) {
  const folder = path.join(root, name);
  const applications = path.join(folder, 'Applications');
  fs.mkdirSync(applications, { recursive: true });
  server.set(seed);
  const t = {
    ...{ folder, applications, server, look },
    url: `http://127.0.0.1:${server.port}/`,
    web: server.state(),
    files: makeFiles(folder, seed),
    cut: 3 + dice(`${seed}cut`).int(0, 2),
  };
  if (jobs.includes('photo')) look('photo', path.join(folder, 'house.jpg'));
  if (jobs.includes('video')) look('film', path.join(folder, 'lake.mov'), String(FILM));
  if (jobs.includes('install')) t.image = mac.makeImage(folder, applications);
  return t;
}

/** The judge, for one job: `{ right, got }`. In the long test both events lie in one calendar (`among`). */
function verdict(job, t, among = false) {
  const numbers = (text) => text.trim().split(/\s+/).map(Number);
  try {
    if (web.right[job]) {
      const state = t.server.state();
      const made = job === 'mail' ? state.sent : state.events.filter((e) => e.made);
      return { right: web.right[job](state, among), got: JSON.stringify(made).slice(0, 300) };
    }
    const about = { ...t, want: t.files.want };
    if (job === 'photo') about.look = numbers(t.look('upright', path.join(t.folder, 'house.jpg')));
    if (job === 'video') {
      const film = [path.join(t.folder, 'short.mov'), mac.strayFilm()].find((f) => f && fs.existsSync(f));
      about.look = film && numbers(t.look('cut', film));
    }
    return judge[job](about);
  } catch (e) {
    return { right: false, got: `could not be judged: ${e.code || e.message}`.slice(0, 300) };
  }
}

/** Waits for the end of the program, or of the time, and keeps an eye on where it goes. */
async function follow({ it, limit, onLook = () => {}, done = () => false }) {
  const began = Date.now();
  const seconds = () => +((Date.now() - began) / 1000).toFixed(1);
  let away = 0;
  for (let look = 1; ; look++) {
    if (it && it.gone) return { seconds: seconds(), end: it.failed || `ended (${it.code})` };
    if (seconds() > limit) return { seconds: seconds(), end: 'time over' };
    if (done()) return { seconds: seconds(), end: 'done' };
    await sleep(250);
    const front = mac.frontApp();
    away = it && front && mac.PRIVATE.has(front.id) ? away + 1 : 0;
    if (away >= 4) return { seconds: seconds(), end: `went to ${front.name}` };
    if (look % 8 === 0) onLook(seconds());
  }
}

/** What stands in the way of a job, or ''. */
function obstacle(job) {
  const app = mac.APPS[JOBS[job].needs];
  if (app && !mac.installed(app)) return `${app.name} is not installed`;
  return '';
}

function refuse(jobs) {
  const stop = (text) => {
    throw Object.assign(new Error(text), { exit: 3 });
  };
  const running = mac.running();
  const open = mac.MAY_HOLD_WORK.filter(
    (k) => jobs.some((j) => JOBS[j].needs === k) && running.has(mac.APPS[k].id),
  );
  if (open.length)
    stop(`Please close ${open.map((k) => mac.APPS[k].name).join(' and ')} first: it may hold your work.`);
  if (jobs.includes('install') && fs.existsSync(mac.VOLUME)) stop(`Please eject ${mac.VOLUME} first.`);
  if (jobs.includes('video') && mac.strayFilm())
    stop(
      `There is already a ${mac.strayFilm()}. Move it away first, so that it is not mistaken for the answer.`,
    );
  if (!mac.mayUseWindows())
    stop('Allow this terminal under System Settings > Privacy & Security > Accessibility, then start again.');
}

async function deskTest(o, say = console.log) {
  if (!screen.MAC) throw new Error('The desk test runs on macOS only.');
  const wanted = o.only ? o.only.split(',').map((x) => x.trim()) : NAMES;
  const unknown = wanted.filter((x) => !NAMES.includes(x));
  if (unknown.length)
    throw new Error(`There is no job ${unknown.join(', ')}. There are: ${NAMES.join(', ')}.`);
  const seed = o.seed || crypto.randomBytes(5).toString('hex');
  if (!/^[\w-]+$/.test(seed)) throw new Error('--seed takes letters, digits, - and _.');

  const program = o['by-hand'] ? null : readProgram(o);
  const skipped = wanted
    .map((name) => ({ name, right: false, skipped: obstacle(name) }))
    .filter((x) => x.skipped);
  const jobs = NAMES.filter((x) => wanted.includes(x) && !skipped.some((s) => s.name === x));
  for (const x of skipped) say(`${x.name}: left out, ${x.skipped}`);
  if (!jobs.length) throw Object.assign(new Error('There is nothing left to do.'), { exit: 3 });
  refuse(jobs);

  const before = mac.running();
  const helper = screen.helper('look');
  // /private/tmp and not the hidden folder of the system: the path stands in the long prompt.
  const root = fs.mkdtempSync('/private/tmp/cua-bench-');
  const server = await web.serve();
  const run = {
    ...{ o, say, program, jobs, root, server, before, seed, running: null },
    look: (...args) => screen.tool(helper, args, { timeout: 60000 }),
  };
  stopWithUs(async () => {
    if (run.running) await run.running.stop();
    await cleanUp(run, root);
  });
  say(`Draw ${seed}. Files: ${root}`);
  if (program) say('Hands off mouse and keyboard until it is over. Ctrl+C here stops it.');
  try {
    const { list, seconds } = await (o.long ? longTest(run) : shortTest(run));
    const right = list.filter((x) => x.right).length;
    say(`${right} of ${jobs.length} right in ${seconds} s`);
    const about = { ...o, name: o.name || (program ? '' : 'by hand') };
    return {
      all: right === jobs.length,
      result: make({
        test: o.long ? 'desk-long' : 'desk',
        draw: { seed, jobs: wanted },
        about,
        computer: screen.computer('Safari'),
        result: { right, of: jobs.length, seconds },
        list: [...list, ...skipped],
      }),
    };
  } finally {
    await cleanUp(run, root);
    await mac.quitSafari(before);
    screen.uncover();
    server.close();
  }
}

const VALUES = (o, job) => ({ app: appOf(job), model: o.model, effort: o.effort });
const appOf = (job) => (job ? JOBS[job].app || mac.APPS[JOBS[job].needs].name : 'Safari');

/** Closes what was opened, and brings a film that was saved elsewhere into the folder of the test. */
async function cleanUp({ server, before, jobs, root }, folder) {
  await mac.closeAll(root, before);
  mac.closeTabs(`http://127.0.0.1:${server.port}/`);
  const film = jobs.includes('video') && mac.strayFilm();
  if (film) {
    const name = path.basename(path.dirname(film));
    fs.cpSync(film, path.join(folder, `short-from-${name}.mov`));
    fs.rmSync(film); // it was not there when the test began
  }
}

async function shortTest(run) {
  const { o, say, program, jobs, root, server, before, seed, look } = run;
  const list = [];
  for (const name of jobs) {
    const job = JOBS[name];
    const t = prepare({ root, name, seed: `${seed}-1-${name}`, server, look, jobs: [name] });
    if (program) {
      await mac.handsOff();
      await screen.cover();
    }
    const x = { name, right: false };
    try {
      await job.open(t);
    } catch (e) {
      x.skipped = e.message;
      say(`${name}: not run, ${e.message}`);
      list.push(x);
      await cleanUp(run, t.folder);
      continue;
    }
    const limit = o.limit ?? job.limit ?? 180;
    const it = program && start(program, { ...VALUES(o, name), task: job.say(t), out: root });
    run.running = it;
    if (!program) say(`\n${name}: ${job.say(t)}`);
    let seen = null; // when the judge first found it right
    const look1 = (seconds) => {
      if (seen === null && verdict(name, t).right) seen = seconds;
    };
    const how = await follow({ it, limit, onLook: look1, done: () => !program && seen !== null });
    if (it) await it.stop();
    await sleep(800);
    Object.assign(x, verdict(name, t), how, seen === null ? {} : { seen });
    say(
      `${name.padEnd(9)} ${x.right ? 'right' : 'WRONG'} ${String(x.seconds).padStart(6)} s  ${x.end}  ${x.right ? '' : x.got}`,
    );
    list.push(x);
    await cleanUp(run, t.folder);
    await sleep(700);
    if (it && it.failed) throw Object.assign(new Error(it.failed), { exit: 3 });
  }
  return { list, seconds: +list.reduce((n, x) => n + (x.seconds || 0), 0).toFixed(1) };
}

/** The prompt of the long test. */
function longPrompt(t, jobs) {
  return (
    'Do all of these jobs, one after the other, without a break. Open every app and every file yourself; ' +
    `the files are in the folder ${t.folder}\n${jobs.map((name, i) => `${i + 1}. ${JOBS[name].long(t)}`).join('\n')}`
  );
}

async function longTest(run) {
  const { o, say, program, jobs, root, server, seed, look } = run;
  const t = prepare({ root, name: 'day', seed: `${seed}-long`, server, look, jobs });
  const task = longPrompt(t, jobs);
  if (program) {
    await mac.handsOff();
    await screen.cover();
  } else say(`\n${task}\n`);
  const it = program && start(program, { ...VALUES(o), task, out: root });
  run.running = it;

  const at = {}; // when each job was first right
  const lookAll = (seconds) => {
    for (const name of jobs)
      if (at[name] === undefined && verdict(name, t, true).right) {
        at[name] = seconds;
        say(`${String(seconds).padStart(6)} s  ${name} right`);
      }
  };
  const done = () => !program && jobs.every((name) => at[name] !== undefined);
  const how = await follow({ it, limit: o.limit ?? 900, onLook: lookAll, done });
  if (it) await it.stop();
  await sleep(800);
  say(how.end);
  // The last word is what is there at the end, not what was right for a moment.
  const list = jobs.map((name) => {
    const x = { name, ...verdict(name, t, true) };
    if (x.right) x.seen = at[name] ?? how.seconds;
    if (!x.right) say(`wrong: ${name}: ${x.got}`);
    return x;
  });
  return { list, seconds: how.seconds };
}

module.exports = { deskTest, JOBS, prepare, verdict, longPrompt };
