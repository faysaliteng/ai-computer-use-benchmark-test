'use strict';
// The result of one run as JSON: how it is made, and what has to be in it before it can be compared.
const FORMAT = 1;
const TESTS = ['pages', 'office', 'desk', 'desk-long', 'windows'];

/**
 * `about` comes from the command line: name, version, model, effort, service, run ("2/3"), note.
 * What was not given stays empty; `check` says so, and the run is still worth something to its owner.
 */
function make({ test, draw, about, computer, result, list }) {
  const [number, of] = (about.run || '1/1').split('/').map(Number);
  return {
    format: FORMAT,
    test,
    draw,
    program: { name: about.name || '', version: about.version || '', changed: about.changed || '' },
    ai: { model: about.model || '', effort: about.effort || '', service: about.service || '' },
    computer,
    date: new Date().toISOString().slice(0, 10),
    run: { number, of },
    result,
    ...(list ? { list } : {}),
    note: about.note || '',
  };
}

/** Folders of a person, mail addresses (those of the made-up people end in example.com) and keys. */
const PRIVATE =
  /\/Users\/\w|\/home\/\w|[A-Z]:\\+Users\\+\w|[\w.+-]+@(?!example\.com\b)[\w-]+(?:\.[a-z]{2,})+|\bsk-[\w-]{8,}/i;

/** What is missing or cannot be right: a list of sentences, empty when all is well. */
function check(r) {
  const wrong = [];
  const need = (ok, text) => ok || wrong.push(text);
  const text = (x) => typeof x === 'string' && x.trim() !== '';
  if (!r || typeof r !== 'object') return ['This is not a result.'];
  need(r.format === FORMAT, `format has to be ${FORMAT}.`);
  need(TESTS.includes(r.test), `test has to be one of: ${TESTS.join(', ')}.`);
  need(r.draw && text(r.draw.seed), 'draw.seed is missing: without it nobody can repeat the run.');
  need(r.program && text(r.program.name), 'program.name is missing (--name).');
  need(r.program && text(r.program.version), 'program.version is missing (--version): a number or a commit.');
  need(r.ai && text(r.ai.model), 'ai.model is missing (--model). For a program without an AI write "none".');
  need(
    r.ai && text(r.ai.effort),
    'ai.effort is missing (--effort). Write "not set" when there is no such setting.',
  );
  need(
    r.ai && text(r.ai.service),
    'ai.service is missing (--service): the kind of service the model came from.',
  );
  need(r.computer && text(r.computer.system), 'computer.system is missing.');
  need(r.computer && text(r.computer.chip), 'computer.chip is missing.');
  if (['pages', 'office'].includes(r.test))
    need(r.computer && text(r.computer.browser), 'computer.browser is missing (--browser).');
  need(/^\d{4}-\d\d-\d\d$/.test(r.date || ''), 'date has to look like 2026-12-24.');
  const run = r.run || {};
  need(
    Number.isInteger(run.number) && Number.isInteger(run.of) && run.number >= 1 && run.number <= run.of,
    'run has to say which run this is, of how many (--run 1/3).',
  );
  const s = r.result || {};
  need(Number.isInteger(s.right) && Number.isInteger(s.of) && s.right <= s.of, 'result needs right and of.');
  need(typeof s.seconds === 'number' && s.seconds >= 0, 'result.seconds is missing.');
  if (r.test !== 'office') {
    const list = Array.isArray(r.list) ? r.list : [];
    need(list.length, 'list is missing: every page or job, also the ones that went wrong.');
    const right = list.filter((x) => x.right === true).length;
    need(
      !list.length || right === s.right,
      `result.right is ${s.right}, but the list has ${right} right ones.`,
    );
  }
  const secret = PRIVATE.exec(JSON.stringify(r));
  need(!secret, `There is something private in it: ${secret && secret[0]}…`);
  return wrong;
}

module.exports = { FORMAT, TESTS, make, check };
