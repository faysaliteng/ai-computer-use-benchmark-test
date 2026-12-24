'use strict';
// `node bench.js pages` and `node bench.js office`.
const crypto = require('node:crypto');
const P = require('./pages.js');
const { readProgram, outFolder, stopWithUs, sleep } = require('./program.js');
const { race } = require('./race.js');
const screen = require('./screen.js');
const { make } = require('./result.js');

/** Checks the options of a draw, and turns them into what the pages read from their address. */
function drawOf(kind, o) {
  const seed = o.seed || crypto.randomBytes(5).toString('hex');
  if (!/^[\w-]+$/.test(seed)) throw new Error('--seed takes letters, digits, - and _.');
  if (kind === 'office') {
    const jobs = o.jobs ?? 7;
    if (jobs < 1 || jobs > 8) throw new Error('--jobs takes 1 to 8.');
    return { draw: { seed, jobs }, query: { seed, jobs } };
  }
  const pages = o.pages ?? 30;
  const count = o.count ?? pages;
  const level = o.level || 'mix';
  if (![26, 30].includes(pages))
    throw new Error(
      '--pages takes 30 (all tasks) or 26 (the first version of the test). For fewer pages: --count.',
    );
  if (!count) throw new Error('--count takes 1 or more.');
  if (!/^(?:mix|[1-5])$/.test(level))
    throw new Error('--level takes 1 (easy) to 5 (nearly impossible), or mix.');
  const only = pages === 26 ? { only: P.FIRST.join(',') } : {};
  return { draw: { seed, pages, count, level }, query: { seed, count, level, ...only } };
}

const line = (x, i) =>
  `${String(i + 1).padStart(3)}  level ${x.level}  ${x.name.padEnd(18)} ${x.right ? 'yes' : 'NO '} ` +
  `${String(x.seconds).padStart(6)} s${x.wrong ? `  ${x.wrong} wrong` : ''}`;

/** Runs the test and gives back `{ result, all }`: the JSON of the run, and whether everything was right. */
async function browserTest(kind, o, say = console.log) {
  const { draw, query } = drawOf(kind, o);
  if (o.browser && process.platform === 'win32')
    throw new Error('--browser works on macOS and Linux. On Windows the test opens in your default browser.');
  const program = o['by-hand'] ? null : readProgram(o);
  const out = program && outFolder();
  const server = await P.serve();
  const over = (x) => x.k === (kind === 'office' ? 'finish' : 'all');
  const values = { task: P.SAY[kind], app: o.browser || '', model: o.model, effort: o.effort, out };
  const computer = screen.computer(o.browser);
  let running = null;
  stopWithUs(async () => running && (await running.stop()));

  try {
    say(
      `Draw ${draw.seed}: ${kind === 'office' ? `one office job of ${draw.jobs} parts` : `${draw.count} pages`}.`,
    );
    if (o.cover && screen.MAC && program) await screen.cover();
    const page = `${kind === 'office' ? 'work' : 'start'}.html?${new URLSearchParams(query)}`;
    screen.openPage(`http://127.0.0.1:${server.port}/${page}`, o.browser);

    let how = { why: '', clock: 0, starts: 0, left: 0, leftTo: [] };
    if (program) {
      // Not before the page says itself that it is in front: the program would look at another window.
      for (let i = 0; i < 75 && !P.inFront(server.told); i++) await sleep(200);
      if (!P.inFront(server.told))
        throw Object.assign(new Error('The test page did not come to the front, so nothing was started.'), {
          exit: 3,
        });
      if (!computer.browser) computer.browser = (screen.frontApp() || { name: '' }).name;
      say(`Hands off mouse and keyboard until it is over. Ctrl+C here stops it. Its output: ${out}`);
      how = await race({
        program,
        values,
        isOver: () => server.told.some(over),
        limit: o.limit ?? 1200,
        again: o.again ?? 4,
        guard: !o['may-leave'],
        onStart: (it) => (running = it),
      });
    } else {
      say(`Do it by hand, or start your program yourself and give it this sentence:\n\n  ${P.SAY[kind]}\n`);
      const done = await server.wait(over, (o.limit || 0) * 1000);
      how.why = done ? 'all done' : `limit of ${o.limit} s`;
    }
    if (how.failed) throw Object.assign(new Error(how.failed), { exit: 3 });
    return report(kind, o, { draw, computer, how, told: server.told, say });
  } finally {
    screen.uncover();
    server.close();
  }
}

function report(kind, o, { draw, computer, how, told, say }) {
  const { why, clock, starts, left, leftTo } = how;
  const about = { ...o, name: o.name || (o['by-hand'] ? 'by hand' : '') };
  const ran = starts ? { clock, starts, left, leftTo } : {};
  let result;
  let list;
  if (kind === 'office') {
    result = P.officeOf(told) || {
      right: 0,
      of: draw.jobs,
      seconds: clock,
      clicks: 0,
      wrong: ['Finish was never pressed'],
    };
    say(`${result.right} of ${result.of} right in ${result.seconds} s, ${result.clicks} clicks`);
    for (const x of result.wrong) say(`  wrong: ${x}`);
  } else {
    list = P.pagesOf(told);
    list.forEach((x, i) => say(line(x, i)));
    const sum = (key) => list.reduce((n, x) => n + x[key], 0);
    result = {
      right: list.filter((x) => x.right).length,
      of: draw.count,
      seen: list.length,
      seconds: +sum('seconds').toFixed(1),
      wrong: sum('wrong'),
    };
    say(
      `${result.right} of ${result.of} right in ${result.seconds} s, ${result.wrong} wrong clicks or answers`,
    );
  }
  if (starts) say(`Started ${starts} times, left the test window ${left} times; end: ${why}`);
  if (result.right < result.of && how.said)
    say(`The last thing the program said:\n${how.said.trim().split('\n').slice(-6).join('\n')}`);
  result = { ...result, ...ran, why };
  return {
    result: make({ test: kind, draw, about, computer, result, list }),
    all: result.right === result.of,
  };
}

module.exports = { browserTest, drawOf };
