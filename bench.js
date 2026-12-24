#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const { parse } = require('./lib/options.js');

const HELP = `
AI Computer Use Benchmark Test: how well does a program use a computer?

  node bench.js pages     30 small browser pages, easy to nearly impossible, one after the other
  node bench.js office    one long job over a small office page: mail, orders, a board, a calendar ...
  node bench.js desk      real apps on a Mac: Safari, Finder, Word, VS Code, Preview, QuickTime Player
  node bench.js check <file.json>      is a result complete?
  node bench.js table <folder>         the results in a folder as tables (--into README.md: into a text)

Who is tested (one of these three)
  --agent "<command with {task} in it>"    any program with a command line; no shell is involved
  --agent-file agents/<name>.json          the same, from a file
  --by-hand                                only opens the test and judges: for a person, or a program with a window

In the command: {task} the sentence, {app} the app of the job, {model} {effort} from below,
{here} the folder of the agent file, {out} a fresh folder, {env:NAME} an environment variable.

The draw
  --seed abc      the same test again; without it a new one is drawn, and its seed is printed
  --count 10      fewer pages (pages)              --level 1..5    only one level (pages)
  --pages 26      the first version of the test (pages)
  --jobs 7        how many parts, 1 to 8 (office)
  --only a,b      only these jobs (desk)           --long          all jobs in one prompt (desk)

The rules
  --browser Safari    in this browser instead of your default one (macOS, Linux)
  --limit 1200        seconds for everything (desk: seconds for one job)
  --again 4           how often the sentence is given again when the program stops early (pages, office)
  --may-leave         do not stop a program that goes to another app (pages, office; macOS)
  --cover             a grey sheet over your other windows (pages, office; macOS; always on in desk)

The result
  --json <file>       writes it as JSON, with what you state here:
  --name --version --model --effort --service --run 1/3 --note

The program under test uses your real mouse and keyboard. Close what is private before you start.
`;

/** `kinds('text', 'a b')` is `{ a: 'text', b: 'text' }`. */
const kinds = (kind, names) => Object.fromEntries(names.split(' ').map((name) => [name, kind]));
const SPEC = {
  ...kinds('text', 'agent agent-file seed level only browser json into'),
  ...kinds('text', 'name version model effort service run note'),
  ...kinds('number', 'count pages jobs limit again'),
  ...kinds('yes', 'by-hand long may-leave cover'),
};

/** 0 everything right, 1 not everything, 2 used wrongly, 3 the test could not be started. */
async function main(argv) {
  if (!argv.length || argv.some((a) => /^(?:--?h|--?help|help)$/.test(a))) {
    console.log(HELP.trim());
    return 0;
  }
  const { options, rest } = parse(argv, SPEC);
  const [command, file] = rest;
  if (command === 'check') {
    if (!file) throw new Error('Which file? node bench.js check <file.json>');
    const wrong = require('./lib/result.js').check(JSON.parse(fs.readFileSync(file, 'utf8')));
    console.log(wrong.length ? wrong.join('\n') : 'Complete.');
    return wrong.length ? 1 : 0;
  }
  if (command === 'table') {
    const { load, overview, byJob, fill } = require('./lib/table.js');
    if (options.into) {
      const text = fs.readFileSync(options.into, 'utf8');
      fs.writeFileSync(options.into, fill(text, load(file || 'results')));
      return 0;
    }
    for (const [name, results] of Object.entries(load(file || 'results'))) {
      console.log(`\n${name}\n\n${overview(results)}`);
      if (results.every((r) => r.list)) console.log(`\n${byJob(results)}`);
    }
    return 0;
  }
  let done;
  if (command === 'pages' || command === 'office')
    done = await require('./lib/browser-test.js').browserTest(command, options);
  else if (command === 'desk') done = await require('./desk/run.js').deskTest(options);
  else throw new Error(`There is no test "${command}". See: node bench.js help`);

  if (options.json) {
    fs.writeFileSync(options.json, `${JSON.stringify(done.result, null, 2)}\n`);
    console.log(`Written: ${options.json}`);
  }
  return done.all ? 0 : 1;
}

main(process.argv.slice(2)).then(
  (code) => process.exit(code),
  (e) => {
    console.error(e.message);
    process.exit(e.exit || 2);
  },
);
