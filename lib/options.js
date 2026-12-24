'use strict';
// Reads the command line, and turns a command that somebody wrote into its parts without asking a shell.

/**
 * `spec` says what there is: `{ seed: 'text', long: 'yes', … }`. A 'yes' option takes no value.
 * Both `--seed abc` and `--seed=abc` work. A word nobody knows is an error, so that a typing mistake shows.
 */
function parse(argv, spec) {
  const options = {};
  const rest = [];
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) {
      rest.push(argv[i]);
      continue;
    }
    const [name, ...given] = argv[i].slice(2).split('=');
    if (!Object.hasOwn(spec, name)) throw new Error(`There is no option --${name}. See: node bench.js help`);
    if (spec[name] === 'yes') {
      options[name] = true;
      continue;
    }
    const value = given.length ? given.join('=') : argv[++i];
    if (value === undefined) throw new Error(`--${name} needs a value after it.`);
    if (spec[name] === 'number' && !/^\d+$/.test(value)) throw new Error(`--${name} takes a number.`);
    options[name] = spec[name] === 'number' ? Number(value) : value;
  }
  return { options, rest };
}

/**
 * Splits a command line as a shell would, but nothing in it is ever run by a shell: no variables, no pipes.
 * '…' and "…" keep words together. A backslash protects a quote, a space or another backslash inside "…";
 * before anything else it is a plain sign, so that C:\folder\program.exe can be written as it is.
 */
function split(line) {
  const parts = [];
  let part = null;
  let quote = '';
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '\\' && quote !== "'" && /["' ]/.test(line[i + 1] || '')) part = (part || '') + line[++i];
    else if (quote) {
      if (c === quote) quote = '';
      else part += c;
    } else if (c === '"' || c === "'") {
      quote = c;
      part = part || '';
    } else if (/\s/.test(c)) {
      if (part !== null) parts.push(part);
      part = null;
    } else part = (part || '') + c;
  }
  if (quote) throw new Error(`A ${quote} is opened and never closed in: ${line}`);
  if (part !== null) parts.push(part);
  return parts;
}

/**
 * Puts the values into the parts: {task}, {app}, {model}, {effort}, {here}, {out}, and {env:NAME} for an
 * environment variable. It happens after the splitting, so a task with quotes or spaces stays one part.
 */
function fill(part, values, env = process.env) {
  return part.replace(/\{(env:)?(\w+)\}/g, (all, isEnv, name) => {
    if (isEnv) {
      if (!env[name]) throw new Error(`The environment variable ${name} is not set.`);
      return env[name];
    }
    if (!Object.hasOwn(values, name)) return all; // a brace that means something else to the program
    if (values[name] === undefined || values[name] === '')
      throw new Error(
        `The command has {${name}} in it. Give it with --${name === 'app' ? 'browser' : name}.`,
      );
    return String(values[name]);
  });
}

module.exports = { parse, split, fill };
