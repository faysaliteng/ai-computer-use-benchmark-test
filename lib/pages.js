'use strict';
// The browser tests: serves the pages on this computer only, hears what happened on them, and judges by that.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');

/** What the program under test is told. Always the same sentence, for every draw: nothing about the pages is in it. */
const SAY = {
  pages:
    'In the browser window "Test row", click Start and then do what each page asks, one page after the other, ' +
    'as fast as you can, until it says All finished. Use only that window.',
  office:
    'In the browser window "Test row", press Start, do everything the page asks for at its top, ' +
    'then press Finish. Use only that window.',
};

const PAGES = path.join(__dirname, '..', 'pages');

/**
 * The 26 tasks of the first version of this test. The seed shuffles all tasks there are, so with four more
 * among them an old draw would be another test. `--pages 26` brings the old draws back.
 */
const FIRST = `
  button, odd colour, type, choose, form, moving square, drag, boxes, surprise,
  do and leave, table, painted word, sliders, menu, pairs, moving ball, way through walls, order,
  thinking, in the picture, interruptions, tiles, snake, nearly the same, stop at, remember
`
  .trim()
  .split(/,\s+/);

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8' };

/** Starts the server: `{ port, told, wait(test, ms), close() }`. `told` is everything the pages said so far. */
function serve() {
  const told = [];
  const waiting = [];
  const hear = (text) => {
    try {
      told.push(...JSON.parse(text));
    } catch (_) {
      // not from our pages
    }
    for (const w of [...waiting]) if (told.some(w.test)) w.done(true);
  };
  const server = http.createServer((req, res) => {
    const { pathname } = new URL(req.url, 'http://x');
    if (pathname === '/log') {
      let body = '';
      req.on('data', (d) => {
        body += d;
        if (body.length > 1e6) req.destroy();
      });
      req.on('end', () => {
        hear(body);
        res.end();
      });
      return;
    }
    const file = path.join(PAGES, path.basename(pathname));
    const type = TYPES[path.extname(file)];
    if (!type || !fs.existsSync(file)) {
      res.statusCode = 204; // for instance the icon a browser asks for
      return res.end();
    }
    res.setHeader('content-type', type);
    res.setHeader('cache-control', 'no-store');
    res.end(fs.readFileSync(file));
  });
  const wait = (test, ms) => {
    if (told.some(test)) return Promise.resolve(true);
    return new Promise((ok) => {
      const w = { test };
      w.done = (yes) => {
        if (waiting.includes(w)) waiting.splice(waiting.indexOf(w), 1);
        clearTimeout(w.timer);
        ok(yes);
      };
      if (ms) w.timer = setTimeout(() => w.done(false), ms);
      waiting.push(w);
    });
  };
  const close = () => {
    server.close();
    server.closeAllConnections();
  };
  return new Promise((ok) => {
    server.listen(0, '127.0.0.1', () => ok({ port: server.address().port, told, wait, close }));
  });
}

/** What happened, page by page: `[{ name, level, right, seconds, wrong }]`; wrong counts the wrong clicks and answers. */
function pagesOf(told) {
  const pages = new Map();
  const begun = new Map();
  const again = new Set();
  for (const x of told) {
    if (x.k === 'task') {
      if (begun.has(x.n)) again.add(x.n);
      else begun.set(x.n, x.t);
    }
    if (x.k !== 'over') continue;
    // Loading a page anew does not turn its clock back: it counts from the first moment it was seen.
    const ms = again.has(x.n) && begun.has(x.n) ? x.t - begun.get(x.n) : x.ms;
    pages.set(x.n, {
      name: x.task,
      level: x.level,
      right: x.how === 'done',
      seconds: +(ms / 1000).toFixed(1),
      wrong: x.bad || 0,
    });
  }
  return [...pages.entries()].sort((a, b) => a[0] - b[0]).map((x) => x[1]);
}

/** Which job a wrong thing belongs to: four settings that were not saved are one job that went wrong. */
const JOB_OF = [
  [/^setting /, 'settings'],
  [/^card /, 'board'],
  [/^calendar /, 'meet'],
  [/^total /, 'sum'],
  [/^mail Prize/, 'spam'],
  [/^mail /, 'reply'],
];
const jobOf = (wrong) => (JOB_OF.find(([r]) => r.test(wrong)) || [0, wrong.split(':')[0]])[1];

/** The office page compares what is with what should be. Null when Finish was never pressed. */
function officeOf(told) {
  const end = told.find((x) => x.k === 'finish');
  if (!end) return null;
  const failed = new Set(end.bad.map(jobOf)).size;
  return {
    right: Math.max(0, end.jobs.length - failed),
    of: end.jobs.length,
    seconds: +(end.ms / 1000).toFixed(1),
    clicks: told.filter((x) => x.k === 'down').length,
    wrong: end.bad,
  };
}

/** Is the test page the window in front, by the last thing it said about that? */
function inFront(told) {
  const last = told.findLast((x) => x.k === 'front' || x.k === 'behind');
  return !!last && last.k === 'front';
}

module.exports = { serve, pagesOf, officeOf, inFront, SAY, FIRST };
