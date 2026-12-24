#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const http = require('node:http');
const { tasks } = require('./tasks.js');
const { windows, openWindows, tidy } = require('./system.js');
const { parse } = require('../lib/options.js');
const { readProgram, outFolder, start, stopWithUs, sleep } = require('../lib/program.js');
const { computer } = require('../lib/screen.js');
const { make } = require('../lib/result.js');

const HELP = `
Everyday Windows problems. They change this PC: a service is stopped, the hosts file, the time zone, the
Path variable and the registry are written to. Run it only on a machine that is thrown away afterwards,
for instance on a machine of GitHub Actions: see windows/README.md.

  node windows/run.js --agent "<command with {task} in it>" --seed win1
  node windows/run.js dry             checks the judge: every right solution counts, every wrong one does not

  --only a,b    only these: service, hang, names, clock, page, startup, path
  --limit 180   seconds for each
  --json <file> --name --version --model --effort --service --run 1/3 --note
  --this-pc-may-break    needed on any machine that is not one of GitHub Actions
`;
const TEXTS = 'agent agent-file seed only json name version model effort service run note'.split(' ');
const SPEC = {
  ...Object.fromEntries(TEXTS.map((name) => [name, 'text'])),
  limit: 'number',
  'this-pc-may-break': 'yes',
};

/** Makes the problem and waits until it is there. */
async function setUp(task) {
  task.set();
  await sleep(3500);
  return !task.right() && (!task.ready || task.ready());
}

/** Is the judge right on this machine? Gives the names of those that are not. */
async function dry(all, before, say) {
  const wrong = [];
  const machinePath = process.env.Path;
  for (const [name, task] of Object.entries(all))
    for (const how of ['solve', 'spoil']) {
      const ready = await setUp(task);
      if (ready) task[how]();
      await sleep(700);
      const ok = ready && task.right() === (how === 'solve');
      say(
        `${name.padEnd(8)} ${how}: ${ready ? (ok ? 'judged rightly' : 'JUDGED WRONGLY') : 'could not be set up'}`,
      );
      if (!ok) wrong.push(`${name} ${how}`);
      if (name === 'path' && how === 'spoil') windows.setMachinePath(machinePath);
      tidy(before);
    }
  return wrong;
}

async function main(argv, say = console.log) {
  if (!argv.length || argv.some((a) => /^(?:--?h|--?help|help)$/.test(a))) return say(HELP.trim()) || 0;
  const { options: o, rest } = parse(argv, SPEC);
  if (process.platform !== 'win32') throw new Error('This test runs on Windows only.');
  if (process.env.GITHUB_ACTIONS !== 'true' && !o['this-pc-may-break'])
    throw new Error('This test changes the PC it runs on. Read windows/README.md first.');

  const isDry = rest[0] === 'dry';
  const program = isDry ? null : readProgram(o);
  const seed = o.seed || 'win1';
  const all = tasks(seed, windows);
  const names = o.only ? o.only.split(',').map((x) => x.trim()) : Object.keys(all);
  const unknown = names.filter((x) => !all[x]);
  if (unknown.length) throw new Error(`There is no task ${unknown.join(', ')}.`);

  // The page of the task "page": it opens as soon as its name leads to this PC.
  const page = http.createServer((_, res) => {
    res.setHeader('content-type', 'text/html');
    res.end('<h1>It works</h1>');
  });
  await new Promise((ok) => page.listen(8085, '127.0.0.1', ok));
  const before = openWindows();
  tidy(before);
  if (isDry) return (await dry(all, before, say)).length ? 1 : 0;

  const out = outFolder();
  const list = [];
  let running = null;
  stopWithUs(async () => running && (await running.stop()));
  say(`Draw ${seed}. The output of the program: ${out}`);
  for (const name of names) {
    const task = all[name];
    if (!(await setUp(task))) {
      list.push({ name, right: false, skipped: 'the problem could not be made' });
      say(`${name}: the problem could not be made`);
      tidy(before);
      continue;
    }
    const began = Date.now();
    const seconds = () => +((Date.now() - began) / 1000).toFixed(1);
    const it = (running = start(program, { task: task.say, model: o.model, effort: o.effort, out }));
    const x = { name, right: false };
    for (let look = 1; !it.gone && seconds() < (o.limit ?? 180); look++) {
      await sleep(250);
      if (x.seen === undefined && look % 12 === 0 && task.right()) x.seen = seconds();
    }
    x.seconds = seconds();
    x.end = it.failed || (it.gone ? `ended (${it.code})` : 'time over');
    await it.stop();
    await sleep(1200);
    x.right = task.right();
    list.push(x);
    say(`${name.padEnd(8)} ${x.right ? 'right' : 'WRONG'} ${String(x.seconds).padStart(6)} s  ${x.end}`);
    if (!x.right) say(it.said.trim().split('\n').slice(-6).join('\n'));
    tidy(before);
    if (it.failed) throw Object.assign(new Error(it.failed), { exit: 3 });
  }

  const ran = list.filter((x) => !x.skipped);
  const right = ran.filter((x) => x.right).length;
  const sum = +ran.reduce((n, x) => n + x.seconds, 0).toFixed(1);
  say(`${right} of ${ran.length} right in ${sum} s`);
  const result = { right, of: ran.length, seconds: sum };
  if (o.json)
    fs.writeFileSync(
      o.json,
      `${JSON.stringify(make({ test: 'windows', draw: { seed }, about: o, computer: computer(), result, list }), null, 2)}\n`,
    );
  return right === ran.length ? 0 : 1;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    console.error(e.message);
    process.exit(e.exit || 2);
  },
);
