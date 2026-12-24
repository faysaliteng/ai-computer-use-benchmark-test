'use strict';
// Turns result files into the tables of the README, so that no number in it is copied by hand.
const fs = require('node:fs');
const path = require('node:path');

/** All results in a folder: `{ 'pages, draw race24a': [result, …] }`, the best one first. */
function load(folder) {
  const groups = {};
  for (const file of fs.readdirSync(folder).sort()) {
    if (!file.endsWith('.json')) continue;
    const r = JSON.parse(fs.readFileSync(path.join(folder, file), 'utf8'));
    (groups[`${r.test}, draw ${r.draw.seed}`] ||= []).push(r);
  }
  for (const list of Object.values(groups))
    list.sort((a, b) => b.result.right - a.result.right || a.result.seconds - b.result.seconds);
  return groups;
}

const row = (cells) => `| ${cells.join(' | ')} |`;
const table = (head, rows) => [row(head), row(head.map(() => '---')), ...rows.map(row)].join('\n');
const changed = ({ program: p }) => (p.changed ? ', changed' : '');
const named = (r) => `${r.program.name} ${r.program.version}${changed(r)}`;
/** A run in which nothing counts, for instance because of a fault of the test, has no place in a table. */
const counts = (r) => r.result.of > 0;

const COLUMNS = {
  Right: (r) => `${r.result.right} of ${r.result.of}`,
  Seconds: (r) => r.result.seconds,
  'Wrong clicks or answers': (r) => (typeof r.result.wrong === 'number' ? r.result.wrong : undefined),
  Starts: (r) => r.result.starts,
  'Questions to the AI': (r) => r.result.questions,
};

/** One line per run. A column that no run has a number for is left out. */
function overview(results) {
  const runs = results.filter(counts);
  const columns = Object.entries(COLUMNS).filter(([, of]) => runs.some((r) => of(r) !== undefined));
  const rows = runs.map((r) => [named(r), ...columns.map(([, of]) => of(r) ?? '')]);
  return table(['Program', ...columns.map(([name]) => name)], rows);
}

/** One line per job, one column per run: the seconds when it was right, otherwise what happened. */
function byJob(results) {
  const runs = results.filter(counts);
  const jobs = [...new Set(runs.flatMap((r) => r.list.map((x) => x.name)))];
  const cell = (x) => {
    if (!x || x.skipped) return '';
    if (!x.right) return x.end === 'time over' ? 'no, time over' : 'no';
    return x.seconds === undefined ? 'right' : `${x.seconds} s`;
  };
  const rows = jobs.map((job) => [job, ...runs.map((r) => cell(r.list.find((x) => x.name === job)))]);
  return table(['Job', ...runs.map((r) => `${r.program.name}${changed(r)}`)], rows);
}

/**
 * Fills the places marked in a text: `<!-- overview: pages, draw race24a -->` and `<!-- jobs: … -->`, each up to
 * `<!-- end -->`. The tests compare the README with this, so a number changed by hand does not stay unseen.
 */
function fill(text, groups) {
  return text.replace(
    /(<!-- (overview|jobs): (.+?) -->\n)[\s\S]*?(<!-- end -->)/g,
    (_, begin, kind, name, end) => {
      if (!groups[name]) throw new Error(`There are no results for "${name}".`);
      return `${begin}\n${(kind === 'jobs' ? byJob : overview)(groups[name])}\n\n${end}`;
    },
  );
}

module.exports = { load, overview, byJob, fill };
