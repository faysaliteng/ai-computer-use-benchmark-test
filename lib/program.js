'use strict';
// The program under test: reads how it is started, starts it, and stops it.
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawn, execFile } = require('node:child_process');
const { split, fill } = require('./options.js');

const sleep = (ms) => new Promise((ok) => setTimeout(ok, ms));
const WINDOWS = process.platform === 'win32';

/** From `--agent "<command>"` or `--agent-file <file>`: `{ name, command: [parts], needs, env, folder, here }`. */
function readProgram(options) {
  if (options.agent && options['agent-file']) throw new Error('Give --agent or --agent-file, not both.');
  let program = { command: options.agent, here: process.cwd() };
  if (options['agent-file']) {
    const file = path.resolve(options['agent-file']);
    program = { ...JSON.parse(fs.readFileSync(file, 'utf8')), here: path.dirname(file) };
  }
  if (!program.command)
    throw new Error('Which program? Give --agent "<command with {task} in it>", or --by-hand.');
  if (typeof program.command === 'string') program.command = split(program.command);
  if (![...program.command, ...Object.values(program.env || {})].some((p) => p.includes('{task}')))
    throw new Error('The command needs {task} where the sentence for the program goes.');
  const missing = (program.needs || []).filter((name) => !process.env[name]);
  if (missing.length) throw new Error(`Set these environment variables first: ${missing.join(', ')}.`);
  return program;
}

/** A fresh folder for what the program writes. It is kept, so that one can look what happened. */
const outFolder = () => fs.mkdtempSync(path.join(os.tmpdir(), 'cua-bench-'));

/**
 * Starts it once: `{ gone, code, failed, said, stop() }`. `values` are the words in braces.
 * Everything it says goes into `<out>/program.log`; the last part is kept in `said`.
 */
function start(program, values) {
  const all = { ...values, here: program.here };
  const [command, ...args] = program.command.map((part) => fill(part, all));
  const env = { ...process.env };
  for (const [name, value] of Object.entries(program.env || {})) env[name] = fill(value, all);
  const cwd = program.folder ? fill(program.folder, all) : values.out;

  const log = fs.createWriteStream(path.join(values.out, 'program.log'), { flags: 'a' });
  const it = { gone: false, code: null, failed: '', said: '' };
  // A group of its own, so that whatever it starts can be stopped together with it.
  const child = spawn(command, args, {
    cwd,
    env,
    stdio: ['ignore', 'pipe', 'pipe'],
    detached: !WINDOWS,
    windowsHide: true,
  });
  child.on('error', (e) => {
    it.failed = `${command} could not be started (${e.code || e.message}).`;
    if (WINDOWS && e.code === 'ENOENT')
      it.failed += ' On Windows name the .exe itself, or node and the script; a .cmd file needs a shell.';
    it.gone = true;
  });
  for (const stream of [child.stdout, child.stderr])
    stream.on('data', (d) => {
      log.write(d);
      it.said = (it.said + d).slice(-8000);
    });
  child.on('close', (code) => {
    it.code = code;
    it.gone = true;
    log.end();
  });

  const send = (signal) => {
    try {
      process.kill(-child.pid, signal);
    } catch (_) {
      // already gone
    }
  };
  /** First asks, then insists: it must not go on using the mouse when the test is over. */
  it.stop = async () => {
    if (!child.pid) return;
    if (WINDOWS) {
      if (!it.gone)
        await new Promise((ok) => execFile('taskkill', ['/PID', String(child.pid), '/T', '/F'], ok));
      for (let i = 0; i < 20 && !it.gone; i++) await sleep(100); // Windows tells of the end a moment later
      return;
    }
    if (!it.gone) {
      send('SIGINT');
      for (let i = 0; i < 15 && !it.gone; i++) await sleep(100);
      if (!it.gone) send('SIGTERM');
      for (let i = 0; i < 7 && !it.gone; i++) await sleep(100);
    }
    send('SIGKILL'); // also for helpers it left behind
    for (let i = 0; i < 20 && !it.gone; i++) await sleep(100);
  };
  return it;
}

/** Whoever ends the test ends the program too, also by closing the window. `end` stops it and tidies up. */
function stopWithUs(end) {
  for (const signal of ['SIGINT', 'SIGTERM', 'SIGHUP'])
    process.once(signal, async () => {
      await end().catch(() => {});
      process.exit(130);
    });
}

module.exports = { readProgram, outFolder, start, stopWithUs, sleep };
