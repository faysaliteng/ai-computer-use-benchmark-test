'use strict';
require('./no-screen.js');
const test = require('node:test');
const assert = require('node:assert');
const { tasks, entries, KEYS } = require('../windows/tasks.js');
const { parse } = require('../windows/system.js');
const old = require('./fixtures/windows.json');

const HOSTS = '# Copyright\r\n127.0.0.1  localhost # this PC\r\n10.1.1.1 build.test\r\n';

/** A Windows made of a few maps: enough for the judge, on every computer. */
function fakeWindows() {
  const running = new Set();
  const services = new Set(['Spooler', 'Audiosrv']);
  const files = new Set();
  const registry = new Map([
    [`${KEYS.machine}|Path`, '%SystemRoot%\\system32;C:\\Windows;"C:\\Program Files\\Git\\cmd\\"'],
    [`${KEYS.user}|Path`, '%USERPROFILE%\\bin;C:\\Tools\\old'],
  ]);
  let zone = 'UTC';
  let hosts = HOSTS;
  const name = (file) => file.split('\\').pop();
  const asQuery = { REG_DWORD: (x) => `0x${(+x).toString(16)}` };
  return {
    serviceRuns: (x) => services.has(x),
    startService: (x) => services.add(x),
    stopService: (x) => services.delete(x),
    startServiceAtBoot() {},
    isRunning: (exe) => running.has(exe),
    start: (file) => running.add(name(file)),
    end: (exe) => running.delete(exe),
    getValue: (key, value) => registry.get(`${key}|${value}`) ?? null,
    setValue: (key, value, type, data) => registry.set(`${key}|${value}`, (asQuery[type] || String)(data)),
    dropValue: (key, value) => registry.delete(`${key}|${value}`),
    zone: () => zone,
    setZone: (id) => (zone = id),
    hosts: () => hosts,
    setHosts: (text) => (hosts = text),
    setUserPath: (text) => registry.set(`${KEYS.user}|Path`, text),
    setMachinePath: (text) => registry.set(`${KEYS.machine}|Path`, text),
    variable: (x) => ({ SystemRoot: 'C:\\Windows', USERPROFILE: 'D:\\Home' })[x],
    makeProgram: (file) => files.add(file),
    makeFolder() {},
    write: (file) => files.add(file),
    exists: (file) => files.has(file),
    remove: (file) => files.delete(file),
  };
}

test('a seed gives the Windows tasks it always gave', () => {
  for (const [seed, was] of Object.entries(old)) {
    const now = Object.entries(tasks(seed, fakeWindows())).map(([name, t]) => [name, t.say]);
    assert.deepStrictEqual(Object.fromEntries(now), was, seed);
  }
});

for (const name of Object.keys(tasks('x', fakeWindows())))
  test(`the judge of "${name}": right counts, wrong and nothing do not`, () => {
    for (let i = 0; i < 20; i++) {
      const task = tasks(`seed${i}`, fakeWindows())[name];
      task.set();
      assert.strictEqual(task.ready ? task.ready() : true, true);
      assert.strictEqual(task.right(), false, 'nothing was done yet');
      task.solve();
      assert.strictEqual(task.right(), true, task.say);
      task.set();
      assert.strictEqual(task.right(), false, 'the problem can be made again');
      task.spoil();
      assert.strictEqual(task.right(), false, 'the likely mistake');
    }
  });

test('the page: a lost entry or a second address is wrong', () => {
  const w = fakeWindows();
  const { page } = tasks('win1', w);
  page.set();
  page.solve();
  const good = w.hosts();
  w.setHosts(good.replace('10.1.1.1 build.test\r\n', ''));
  assert.strictEqual(page.right(), false);
  const host = /http:\/\/([\w.]+):/.exec(page.say)[1];
  w.setHosts(`${good}10.0.0.99 ${host}\r\n`);
  assert.strictEqual(page.right(), false);
  w.setHosts(good.replaceAll('    ', '\t'));
  assert.strictEqual(page.right(), true, 'other spaces are fine');
  assert.deepStrictEqual(entries(HOSTS), [['127.0.0.1', 'localhost'], ['10.1.1.1', 'build.test']]); // prettier-ignore
});

test('the path: written out in full it is the same Path', () => {
  const w = fakeWindows();
  const { path } = tasks('win1', w);
  path.set();
  const folder = /its folder (\S+) is/.exec(path.say)[1];
  assert.strictEqual(
    w.getValue(KEYS.user, 'Path'),
    '%USERPROFILE%\\bin',
    'left over from another run, so removed',
  );
  w.setMachinePath(`C:\\Windows\\System32;C:\\WINDOWS\\;C:\\Program Files\\Git\\cmd;${folder}\\`);
  assert.strictEqual(path.right(), true);
  w.setMachinePath(`C:\\Windows\\System32;${folder}`);
  assert.strictEqual(path.right(), false, 'two folders are gone');
});

test('startup: removing the entry is right too, removing the program is not', () => {
  const w = fakeWindows();
  const { startup } = tasks('win1', w);
  startup.set();
  const name = /The program (.+) starts/.exec(startup.say)[1];
  w.dropValue(KEYS.startup, name);
  assert.strictEqual(startup.right(), true);
  startup.set();
  w.setValue(KEYS.approved, name, 'REG_BINARY', '020000000000000000000000');
  assert.strictEqual(startup.right(), false, 'an even first byte means it is still on');
});

test('the answers of the Windows tools are understood', () => {
  const reg = '\r\nHKEY_CURRENT_USER\\Environment\r\n    Path    REG_EXPAND_SZ    C:\\a;C:\\b c\r\n\r\n';
  assert.strictEqual(parse.value(reg, 'Path'), 'C:\\a;C:\\b c');
  assert.strictEqual(parse.value('ERROR: The system was unable to find the specified key', 'Path'), null);
  assert.strictEqual(parse.runs('        STATE              : 4  RUNNING \r\n'), true);
  assert.strictEqual(parse.runs('        STATE              : 1  STOPPED \r\n'), false);
  assert.deepStrictEqual(parse.windows('12 notepad\r\n\r\nerror\r\n7 a b\r\n'), [
    { pid: '12', name: 'notepad' },
    { pid: '7', name: 'a b' },
  ]);
});
