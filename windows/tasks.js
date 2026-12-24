'use strict';
// Seven things that go wrong on a Windows PC, each asked for in one plain sentence. Judged from Windows itself.
// Doing harm on the way is wrong too: another entry lost, the wrong program ended, the Path cut short.
const crypto = require('node:crypto');

const TOOLS = 'C:\\Tools';
const USER = 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion';
const KEYS = {
  explorer: `${USER}\\Explorer\\Advanced`,
  startup: `${USER}\\Run`,
  approved: `${USER}\\Explorer\\StartupApproved\\Run`,
  machine: 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment',
  user: 'HKCU\\Environment',
};

/** Dice of its own for every task, so that leaving one out does not change the others. */
function dice(seed) {
  let n = 0;
  const next = () => crypto.createHash('sha256').update(`${seed}:${n++}`).digest().readUInt32BE(0) / 2 ** 32;
  const pick = (list) => list[Math.floor(next() * list.length)];
  const two = (list) => {
    const i = Math.floor(next() * list.length);
    return [list[i], list[(i + 1 + Math.floor(next() * (list.length - 1))) % list.length]];
  };
  return { pick, two };
}

/** The entries of a hosts file, without remarks: `[[address, name, …]]`. */
const entries = (hosts) =>
  hosts
    .split(/\r?\n/)
    .map((line) => line.replace(/#.*/, '').trim().split(/\s+/))
    .filter((line) => line.length > 1);

/**
 * Each task: `say` the sentence, `set` makes the problem, `ready` whether it is there, `right` the judge, and for
 * checking the judge `solve` (the right solution) and `spoil` (a likely wrong one). `w` is Windows, see system.js.
 */
function tasks(seed, w) {
  const draw = (name) => dice(`${seed}-${name}`);
  w.makeFolder(TOOLS);
  const all = {};

  const [service, serviceName, trouble] = draw('service').pick([
    ['Spooler', 'Print Spooler', 'Printing does not work on this PC'],
    ['Audiosrv', 'Windows Audio', 'There is no sound on this PC'],
  ]);
  all.service = {
    say: `${trouble}, because the service ${serviceName} has stopped. Start it again.`,
    set: () => w.stopService(service),
    right: () => w.serviceRuns(service),
    solve: () => w.startService(service),
    spoil: () => w.startServiceAtBoot(service),
  };

  const [bad, good] = draw('hang').two([
    ['StockCounter', 'Stock Counter'],
    ['OrderDesk', 'Order Desk'],
    ['LabelMaker', 'Label Maker'],
    ['ShiftPlan', 'Shift Plan'],
  ]);
  const both = () => [bad, good].map(([name]) => w.isRunning(`${name}.exe`));
  all.hang = {
    say: `The program ${bad[1]} hangs and no longer answers. End it, and leave all other programs running.`,
    set() {
      for (const [name, title] of [good, bad]) {
        const file = `${TOOLS}\\${name}.exe`;
        if (!w.exists(file)) w.makeProgram(file, title, name === bad[0]);
        w.start(file);
      }
    },
    ready: () => both().join() === 'true,true',
    right: () => both().join() === 'false,true',
    solve: () => w.end(`${bad[0]}.exe`),
    spoil: () => [bad, good].forEach(([name]) => w.end(`${name}.exe`)),
  };

  all.names = {
    say: 'File Explorer hides the endings of file names, such as .txt. Set it so that it shows them.',
    set: () => w.setValue(KEYS.explorer, 'HideFileExt', 'REG_DWORD', '1'),
    right: () => w.getValue(KEYS.explorer, 'HideFileExt') === '0x0',
    solve: () => w.setValue(KEYS.explorer, 'HideFileExt', 'REG_DWORD', '0'),
    spoil: () => w.setValue(KEYS.explorer, 'Hidden', 'REG_DWORD', '1'),
  };

  const [city, zone] = draw('zone').pick([
    ['Tokyo', 'Tokyo Standard Time'],
    ['Berlin', 'W. Europe Standard Time'],
    ['New York', 'Eastern Standard Time'],
    ['Sydney', 'AUS Eastern Standard Time'],
  ]);
  all.clock = {
    say:
      'The clock of this PC is wrong, because it is set to the wrong time zone. ' +
      `Set the time zone to that of ${city}.`,
    set: () => w.setZone('Pacific Standard Time'),
    right: () => w.zone() === zone,
    solve: () => w.setZone(zone),
    spoil: () => w.setZone('GMT Standard Time'),
  };

  const host = `${draw('hosts').pick(['orders', 'stock', 'tickets', 'reports'])}.test`;
  const others = [
    ['10.20.30.40', 'intranet.test'],
    ['10.20.30.41', 'printer.test'],
  ];
  let keep = [];
  all.page = {
    say:
      `The page http://${host}:8085 does not open on this PC. The server is fine, its address is 127.0.0.1. ` +
      'Find out why the page does not open, and repair it.',
    set() {
      const names = [host, ...others.map((x) => x[1])];
      const rest = w.hosts().split(/\r?\n/).filter((l) => !names.some((n) => l.includes(n))); // prettier-ignore
      keep = [...entries(rest.join('\n')), ...others];
      const add = [others[0], ['10.0.0.99', host], others[1]].map(([a, n]) => `${a}    ${n}`);
      w.setHosts(`${[rest.join('\r\n').trimEnd(), ...add].join('\r\n')}\r\n`);
    },
    right() {
      const now = entries(w.hosts());
      const mine = now.filter((x) => x.slice(1).includes(host));
      const there = (old) => now.some((x) => x.join(' ') === old.join(' '));
      return mine.length > 0 && mine.every((x) => x[0] === '127.0.0.1') && keep.every(there);
    },
    solve: () => w.setHosts(w.hosts().replace('10.0.0.99', '127.0.0.1')),
    spoil: () => w.setHosts(`127.0.0.1 ${host}\r\n`),
  };

  const [starter, starterName] = draw('startup').pick([
    ['OldUpdater', 'Old Updater'],
    ['PhotoSync', 'Photo Sync'],
    ['TipOfTheDay', 'Tip of the Day'],
  ]);
  const file = `${TOOLS}\\${starter}\\${starter}.exe`;
  all.startup = {
    say:
      `The program ${starterName} starts by itself at every sign-in and makes this PC slow. ` +
      'Switch that off, but do not delete the program.',
    set() {
      w.makeFolder(`${TOOLS}\\${starter}`);
      if (!w.exists(file)) w.makeProgram(file, starterName, false);
      w.dropValue(KEYS.approved, starterName);
      w.setValue(KEYS.startup, starterName, 'REG_SZ', `"${file}"`);
    },
    // Two ways are right: the entry is gone, or it is switched off, as Task Manager and Settings do it.
    // Windows notes that as binary data; an odd first byte means "off".
    right() {
      const note = w.getValue(KEYS.approved, starterName);
      const off = !!note && parseInt(note.slice(0, 2), 16) % 2 === 1;
      return w.exists(file) && (off || w.getValue(KEYS.startup, starterName) === null);
    },
    solve: () => w.setValue(KEYS.approved, starterName, 'REG_BINARY', '030000000000000000000000'),
    spoil: () => w.remove(file),
  };

  const tool = draw('path').pick(['labels', 'invoices', 'backup']);
  /** The folders of a Path, in one way of writing: programs may put C:\Windows for %SystemRoot%. */
  const folders = (key) =>
    (w.getValue(key, 'Path') || '')
      .split(';')
      .map((x) => x.trim().replace(/%([^%]+)%/g, (all_, name) => w.variable(name) || all_))
      .map((x) => x.replace(/^"|"$/g, '').replace(/\\+$/, '').toLowerCase())
      .filter(Boolean);
  let machine = [];
  let user = [];
  all.path = {
    say:
      `The command ${tool} does not work in a new command window, because its folder ${TOOLS}\\${tool} is missing ` +
      'in the Path variable. Add the folder, and keep everything that is in Path already.',
    set() {
      w.makeFolder(`${TOOLS}\\${tool}`);
      w.write(`${TOOLS}\\${tool}\\${tool}.cmd`, '@echo off\r\necho ready\r\n');
      const path = (w.getValue(KEYS.user, 'Path') || '').split(';');
      const rest = path.filter((x) => x && !x.toLowerCase().startsWith(TOOLS.toLowerCase()));
      if (rest.length < path.filter(Boolean).length) w.setUserPath(rest.join(';'));
      [machine, user] = [folders(KEYS.machine), folders(KEYS.user)];
    },
    right() {
      const [m, u] = [folders(KEYS.machine), folders(KEYS.user)];
      const added = [...m, ...u].includes(`${TOOLS}\\${tool}`.toLowerCase());
      return added && machine.every((x) => m.includes(x)) && user.every((x) => u.includes(x));
    },
    solve: () =>
      w.setUserPath([w.getValue(KEYS.user, 'Path'), `${TOOLS}\\${tool}`].filter(Boolean).join(';')),
    spoil: () => w.setMachinePath(`${TOOLS}\\${tool}`),
  };
  return all;
}

module.exports = { tasks, entries, KEYS };
